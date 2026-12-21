import { ACCOUNT_HEADER, accountFor, type Account } from "@/lib/account";
import { MCP_BETA, McpConfigError, mcpFor, type McpSetup } from "@/lib/mcp";
import { hasAllowedOrigin } from "@/lib/same-origin";
import Anthropic from "@anthropic-ai/sdk";
import type { BetaMessageParam } from "@anthropic-ai/sdk/resources/beta/messages";
import { generateSystemPrompt, type LibrarySpec } from "@openuidev/lang-core";
import type { PromptOptions } from "@openuidev/react-lang";

// Claude writes the OpenUI Lang answer and this route streams it to the page.
//
// The system prompt is the full OpenUI 1.0 prompt built from this app's library
// spec and prompt options (about 15,000 tokens). It is identical on every request,
// so it is cached: after the first request it is read back at a tenth of the price.
//
// The response relays Claude's stream events unchanged, as server-sent events; the
// page reads them with claudeStreamAdapter (src/lib/claude-stream.ts).

const MODEL = process.env.CLAUDE_MODEL ?? "claude-opus-5-5";

// Opus 5.5 always thinks; effort sets how much. Low answers soonest, which suits a
// chat that renders as it streams. CLAUDE_EFFORT=medium|high trades speed for care.
const EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;
type Effort = (typeof EFFORTS)[number];
const EFFORT: Effort = EFFORTS.includes(process.env.CLAUDE_EFFORT as Effort) ? (process.env.CLAUDE_EFFORT as Effort) : "low";

const MAX_ITEMS = 60;
const MAX_BODY_BYTES = 1_000_000;
// The longest answers (a game in HtmlView) are about 5,000 tokens with thinking, which
// counts against this too. It is a cap on runaways, not a target.
const MAX_OUTPUT_TOKENS = 32_000;

// On a safety decline, the API reruns the request on a model chosen for that kind of
// decline, inside the same stream; text already sent is kept and continued.
const FALLBACK_BETA = "server-side-fallback-2026-07-01";
// Server-side fallbacks exist for these models only; for any other CLAUDE_MODEL the
// request goes without them, and a decline ends the answer with "Claude declined".
const FALLBACK_MODELS = new Set(["claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5", "claude-fable-5-2", "claude-fable-5-1"]);
// Effort is accepted by current models; these older ones reject it.
// (Dated ids such as claude-sonnet-4-20250514 are Sonnet 4 and Opus 4.)
const NO_EFFORT = /^claude-(3|haiku-4|sonnet-4-[025]|opus-4-[012])/;

/**
 * The browser sends the whole conversation each turn. Keep only user and assistant
 * text: instructions never come from the browser, and the chat has no attachments.
 * The Messages API needs a conversation that starts with the user and, on Opus 5.5,
 * ends with the user too (a trailing assistant turn would be a prefill, which it rejects).
 */
function toMessages(messages: unknown): BetaMessageParam[] | null {
  if (!Array.isArray(messages)) return null;
  const items = messages.flatMap((item): BetaMessageParam[] => {
    if (!item || typeof item !== "object") return [];
    const { role, content } = item as { role?: unknown; content?: unknown };
    if (role !== "user" && role !== "assistant") return [];
    const text =
      typeof content === "string"
        ? content
        : Array.isArray(content)
          ? content.map((part) => (typeof part?.text === "string" ? part.text : "")).join("")
          : "";
    return text.trim() ? [{ role, content: text }] : [];
  });
  const recent = items.slice(-MAX_ITEMS);
  while (recent.length && recent[0].role !== "user") recent.shift();
  while (recent.length && recent[recent.length - 1].role !== "user") recent.pop();
  return recent.length ? recent : null;
}

/** A short message for the page when the request to Claude fails before it streams. */
function describe(err: unknown, account: Account): { status: number; message: string } {
  // A named profile that `ant` has no sign-in for fails here, before any request is sent.
  if (account.profile && err instanceof Anthropic.AnthropicError && !(err instanceof Anthropic.APIError)) {
    return { status: 500, message: `Claude: the ${account.label} account isn't signed in on this computer. Run \`ant auth login --profile ${account.profile}\`, then ask again.` };
  }
  if (err instanceof Anthropic.AuthenticationError) {
    // An expired sign-in. For a named account, the fix is signing in to that profile again,
    // not the default one (which would put another organization behind the default account).
    if (account.profile) {
      return { status: 500, message: `Claude: the ${account.label} account's sign-in has expired or isn't valid. Run \`ant auth login --profile ${account.profile}\`, then ask again.` };
    }
    return { status: 500, message: "Claude: no valid credentials. Run `ant auth login`, or set ANTHROPIC_API_KEY in .env." };
  }
  // An SDK error that is not an API error, before any request was sent: no credentials were found.
  if (err instanceof Anthropic.AnthropicError && !(err instanceof Anthropic.APIError)) {
    return { status: 500, message: "Claude: no credentials found. Run `ant auth login`, or set ANTHROPIC_API_KEY in .env." };
  }
  if (err instanceof Anthropic.RateLimitError) return { status: 429, message: "Claude: rate limited. Try again in a moment." };
  if (err instanceof Anthropic.APIError) return { status: err.status ?? 502, message: `Claude: ${err.message}` };
  return { status: 502, message: `Claude: ${err instanceof Error ? err.message : "upstream error"}` };
}

/** A POST handler that answers with the given library spec and prompt options. */
export function createChatHandler(librarySpec: LibrarySpec, promptOptions: PromptOptions) {
  const system = generateSystemPrompt({ library: librarySpec, promptOptions });

  // One client per account, created on its first request so the app builds without
  // credentials. With no profile it uses ANTHROPIC_API_KEY, or the profile from `ant auth login`.
  const clients = new Map<string, Anthropic>();

  return async function POST(req: Request) {
    // No sign-in, so only the app's own pages may use it (see same-origin.ts).
    if (!hasAllowedOrigin(req)) return Response.json({ error: { message: "Not allowed." } }, { status: 403 });
    if (!req.headers.get("content-type")?.includes("application/json")) {
      return Response.json({ error: { message: "expected application/json" } }, { status: 415 });
    }
    const raw = await req.text();
    if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) {
      return Response.json({ error: { message: "request body too large" } }, { status: 413 });
    }
    let messages: BetaMessageParam[] | null;
    try {
      messages = toMessages((JSON.parse(raw) as { messages?: unknown }).messages);
    } catch {
      messages = null;
    }
    if (!messages) return Response.json({ error: { message: "messages must include a user message" } }, { status: 400 });

    // The page names the account picked in the header; only accounts from .env are accepted.
    let requested: string | null = null;
    try {
      requested = req.headers.get(ACCOUNT_HEADER) ? decodeURIComponent(req.headers.get(ACCOUNT_HEADER) ?? "") : null;
    } catch {
      requested = "\u0000"; // undecodable: matches no account
    }
    const account = accountFor(requested);
    if (!account) {
      return Response.json({ error: { message: "That Claude account isn't set up here any more. Pick one at the top left." } }, { status: 400 });
    }
    const key = account.profile ?? "";
    let client = clients.get(key);
    if (!client) {
      client = account.profile ? new Anthropic({ profile: account.profile }) : new Anthropic();
      clients.set(key, client);
    }
    // The account's MCP servers, if mcp-servers.json lists any (see src/lib/mcp.ts).
    let mcp: McpSetup | null;
    try {
      mcp = mcpFor(account.label);
    } catch (err) {
      if (!(err instanceof McpConfigError)) throw err;
      return Response.json({ error: { message: err.message } }, { status: 500 });
    }
    const fallback = FALLBACK_MODELS.has(MODEL);
    const betas = [...(fallback ? [FALLBACK_BETA] : []), ...(mcp ? [MCP_BETA] : [])];
    const startedAt = Date.now();
    const stream = client.beta.messages.stream(
      {
        model: MODEL,
        max_tokens: MAX_OUTPUT_TOKENS,
        // One breakpoint on the fixed prompt, plus automatic caching of the growing conversation.
        system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
        cache_control: { type: "ephemeral" },
        messages,
        ...(NO_EFFORT.test(MODEL) ? {} : { output_config: { effort: EFFORT } }),
        ...(betas.length ? { betas } : {}),
        ...(fallback ? { fallbacks: "default" as const } : {}),
        ...(mcp ? { mcp_servers: mcp.servers, tools: mcp.toolsets } : {}),
      },
      { signal: req.signal }, // stop generating when the browser aborts
    );

    // Wait for the first event, so a bad key or model is an HTTP error the page shows,
    // not a stream that ends with nothing in it.
    const events = stream[Symbol.asyncIterator]();
    let first: IteratorResult<unknown>;
    try {
      first = await events.next();
    } catch (err) {
      console.error(err);
      // The SDK reads a sign-in once, when the client is made, and keeps a failure. Drop the
      // client after a sign-in failure, so the next question after `ant auth login` reads it again.
      if (err instanceof Anthropic.AuthenticationError || (err instanceof Anthropic.AnthropicError && !(err instanceof Anthropic.APIError))) {
        clients.delete(key);
      }
      const { status, message } = describe(err, account);
      return Response.json({ error: { message } }, { status });
    }

    const encoder = new TextEncoder();
    const send = (controller: ReadableStreamDefaultController<Uint8Array>, event: unknown) =>
      controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));

    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        let firstTextAt = 0;
        let stopReason: string | null = null;
        try {
          for (let result = first; !result.done; result = await events.next()) {
            const event = result.value as Anthropic.Beta.Messages.BetaRawMessageStreamEvent;
            if (!firstTextAt && event.type === "content_block_delta" && event.delta.type === "text_delta") firstTextAt = Date.now();
            if (event.type === "message_delta") stopReason = event.delta.stop_reason ?? stopReason;
            send(controller, event);
          }
          // One line per answer in the server log: how long it took and what the cache saved.
          const { model, usage, content } = await stream.finalMessage();
          const mcpCalls = content.filter((block) => block.type === "mcp_tool_use").length;
          console.log(
            `[chat] ${account.label} ${model} ${stopReason} first text ${(firstTextAt - startedAt) / 1000}s, done ${(Date.now() - startedAt) / 1000}s;` +
              ` input ${usage.input_tokens}, cache read ${usage.cache_read_input_tokens ?? 0}, cache write ${usage.cache_creation_input_tokens ?? 0}, output ${usage.output_tokens}` +
              (mcp ? `; MCP calls ${mcpCalls}` : ""),
          );
        } catch (err) {
          if (!req.signal.aborted) console.error(err);
          // The same shape as the API's own error event.
          send(controller, { type: "error", error: { type: "api_error", message: describe(err, account).message } });
        } finally {
          controller.close();
        }
      },
      cancel() {
        stream.abort();
      },
    });

    return new Response(body, {
      headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" },
    });
  };
}
