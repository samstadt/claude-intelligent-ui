import { ACCOUNT_HEADER, accountFor, type Account } from "@/lib/account";
import { MCP_BETA, McpConfigError, mcpFor, type McpSetup } from "@/lib/mcp";
import { hasAllowedOrigin } from "@/lib/same-origin";
import { recordUsage } from "@/lib/usage";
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
// The response relays Claude's stream events as server-sent events (a turn continued
// after pause_turn reads as one message); the page reads them with claudeStreamAdapter
// (src/lib/claude-stream.ts). Each answer's usage is logged and added to the account's
// tally (src/lib/usage.ts).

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

// Web search and web fetch run on Anthropic's servers: Claude searches when a question needs
// current information and reads pages it found or was given. Search costs $10 per 1,000
// searches on top of tokens; fetch costs only the tokens of what it reads. CLAUDE_WEB_TOOLS=off
// turns both off. The caps keep one answer from running up searches or reading huge pages.
const WEB_TOOLS = process.env.CLAUDE_WEB_TOOLS?.trim().toLowerCase() !== "off";
// Models before Claude 4.6 can't filter results with code (dynamic filtering): they call the
// tools directly, or the API rejects the request.
const NO_DYNAMIC_FILTERING = /^claude-(3|haiku-4|sonnet-4-[025]|opus-4-[0125])/;
const DIRECT = NO_DYNAMIC_FILTERING.test(MODEL) ? { allowed_callers: ["direct" as const] } : {};
// This computer's time zone, so searches favor local results and Claude knows the local date.
const TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const WEB_TOOL_DEFS: (Anthropic.Beta.Messages.BetaToolUnion & { name: "web_search" | "web_fetch" })[] = [
  {
    type: "web_search_20260318",
    name: "web_search" as const,
    max_uses: 8,
    ...(TIME_ZONE ? { user_location: { type: "approximate" as const, timezone: TIME_ZONE } } : {}),
    ...DIRECT,
  },
  { type: "web_fetch_20260318", name: "web_fetch" as const, max_uses: 5, max_content_tokens: 20_000, ...DIRECT },
];
// A Console admin can turn web search or web fetch off for an organization; a request that
// includes a disabled tool then fails with a 400 saying it isn't enabled. Such an account
// answers without that tool from then on (until the app restarts).
const WEB_OFF = /\bweb[ _](search|fetch)\b[^.]*\bnot enabled\b/i;
const webOff = new Map<string, Set<string>>();
const WEB_RULES =
  "You can search the web and fetch pages. Use them when the question needs current or changing information (news, prices, schedules, recent releases), and not for stable knowledge. " +
  "Write specific searches: put the date, or the month and year, in them (such as \"world news December 21 2026\"), or name a topic or a news outlet. " +
  "Vague searches such as \"top news today\" find archive and reference pages instead of current ones. " +
  "Check how old each result is: if the results are old, or are index, tag or archive pages, search again with different words before giving up. " +
  "Search results include text from the pages: use it, and fetch a page only when you need more. " +
  "Fetch only addresses that the user gave or that a search returned: other addresses are refused. Many news sites refuse fetches; when one does, use the search results or another source instead of trying that site again. " +
  "When an answer uses them, name the sources in the answer and make each source name a link to the page it came from: Link(\"Reuters\", \"https://…\") where a source is named (such as the corner of a news card), or [Reuters](https://…) inside Text. " +
  "Use the exact address of the article or page from the results, never one you made up, and never show a source as plain Caption or Text. " +
  "Say when you looked if timing matters. Never present search results as your own knowledge.";

/** Today's date where this computer is, for Claude. It changes once a day, so caching holds. */
const today = () =>
  `Today is ${new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: TIME_ZONE })}` +
  (TIME_ZONE ? ` (time zone ${TIME_ZONE}).` : ".");

// A long search turn can pause (stop_reason pause_turn); the server continues it this many times.
const MAX_CONTINUATIONS = 3;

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
    const off = webOff.get(key) ?? new Set<string>();
    const webTools = () => (WEB_TOOLS ? WEB_TOOL_DEFS.filter((tool) => !off.has(tool.name)) : []);
    let tools = [...webTools(), ...(mcp?.toolsets ?? [])];
    const startedAt = Date.now();
    // One request to Claude. A paused turn is continued by sending what it has written so far
    // back as an assistant turn (with the container its code ran in, if any).
    const ask = (conversation: BetaMessageParam[], container?: string) =>
      client.beta.messages.stream(
        {
          model: MODEL,
          max_tokens: MAX_OUTPUT_TOKENS,
          // One breakpoint on the fixed prompt, plus automatic caching of the growing conversation.
          system: [
            { type: "text", text: system, cache_control: { type: "ephemeral" } },
            { type: "text", text: today() },
            ...(webTools().length ? [{ type: "text" as const, text: WEB_RULES }] : []),
          ],
          cache_control: { type: "ephemeral" },
          messages: conversation,
          ...(NO_EFFORT.test(MODEL) ? {} : { output_config: { effort: EFFORT } }),
          ...(betas.length ? { betas } : {}),
          ...(fallback ? { fallbacks: "default" as const } : {}),
          ...(tools.length ? { tools } : {}),
          ...(mcp ? { mcp_servers: mcp.servers } : {}),
          ...(container ? { container } : {}),
        },
        { signal: req.signal }, // stop generating when the browser aborts
      );
    let stream = ask(messages);

    // Wait for the first event, so a bad key or model is an HTTP error the page shows,
    // not a stream that ends with nothing in it.
    let events = stream[Symbol.asyncIterator]();
    let first: IteratorResult<unknown>;
    try {
      for (;;) {
        try {
          first = await events.next();
          break;
        } catch (err) {
          // The account's organization has turned a web tool off: ask again without it.
          const match = err instanceof Anthropic.BadRequestError ? WEB_OFF.exec(err.message) : null;
          const name = match ? `web_${match[1].toLowerCase()}` : "";
          if (!match || off.has(name) || !webTools().some((tool) => tool.name === name)) throw err;
          off.add(name);
          webOff.set(key, off);
          console.warn(`[chat] ${account.label}: ${name.replace("_", " ")} is turned off for this organization; answering without it`);
          tools = [...webTools(), ...(mcp?.toolsets ?? [])];
          stream = ask(messages);
          events = stream[Symbol.asyncIterator]();
        }
      }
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
        const used = { input: 0, cacheRead: 0, cacheWrite: 0, output: 0, webSearches: 0, webFetches: 0, mcpCalls: 0 };
        let model = MODEL;
        let written: Anthropic.Beta.Messages.BetaContentBlockParam[] = [];
        try {
          for (let leg = 0; ; leg++) {
            const canContinue = leg < MAX_CONTINUATIONS;
            let paused = false;
            for (let result = leg === 0 ? first : await events.next(); !result.done; result = await events.next()) {
              const event = result.value as Anthropic.Beta.Messages.BetaRawMessageStreamEvent;
              if (!firstTextAt && event.type === "content_block_delta" && event.delta.type === "text_delta") firstTextAt = Date.now();
              if (event.type === "message_delta") {
                stopReason = event.delta.stop_reason ?? stopReason;
                paused = stopReason === "pause_turn" && canContinue;
              }
              // A continued turn reads as one answer on the page: no second start, and no end
              // (or pause) until the last part.
              if (leg > 0 && event.type === "message_start") continue;
              if (paused && (event.type === "message_delta" || event.type === "message_stop")) continue;
              send(controller, event);
            }
            const final = await stream.finalMessage();
            model = final.model;
            used.input += final.usage.input_tokens;
            used.cacheRead += final.usage.cache_read_input_tokens ?? 0;
            used.cacheWrite += final.usage.cache_creation_input_tokens ?? 0;
            used.output += final.usage.output_tokens;
            used.webSearches += final.usage.server_tool_use?.web_search_requests ?? 0;
            used.webFetches += final.usage.server_tool_use?.web_fetch_requests ?? 0;
            used.mcpCalls += final.content.filter((block) => block.type === "mcp_tool_use").length;
            if (!paused) break;
            // Continue the paused turn with everything written so far.
            written = [...written, ...(final.content as Anthropic.Beta.Messages.BetaContentBlockParam[])];
            stream = ask([...messages, { role: "assistant", content: written }], final.container?.id);
            events = stream[Symbol.asyncIterator]();
          }
          recordUsage(account.label, { model, ...used });
          // One line per answer in the server log: how long it took and what it used.
          console.log(
            `[chat] ${account.label} ${model} ${stopReason} first text ${(firstTextAt - startedAt) / 1000}s, done ${(Date.now() - startedAt) / 1000}s;` +
              ` input ${used.input}, cache read ${used.cacheRead}, cache write ${used.cacheWrite}, output ${used.output}` +
              (used.webSearches || used.webFetches ? `; web searches ${used.webSearches}, fetches ${used.webFetches}` : "") +
              (mcp ? `; MCP calls ${used.mcpCalls}` : ""),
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
