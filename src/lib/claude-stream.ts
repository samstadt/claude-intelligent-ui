import { EventType, type AGUIEvent, type StreamProtocolAdapter } from "@openuidev/react-headless";

/**
 * Reads the Messages API stream that /api/chat relays (Claude's own event types:
 * message_start, content_block_delta, message_delta, message_stop, error) and turns
 * it into the events the chat interface renders: the answer's text, and the tools Claude
 * uses with their results: web search and web fetch (and the code that filters their
 * results), and MCP servers (src/lib/mcp.ts). Thinking blocks, tool listings and a
 * fallback's switch marker are skipped.
 */
export const claudeStreamAdapter = (): StreamProtocolAdapter => ({
  async *parse(response: Response): AsyncIterable<AGUIEvent> {
    const reader = response.body?.getReader();
    if (!reader) throw new Error("No response body");
    const decoder = new TextDecoder();
    let buffer = "";
    let messageId = "";
    let stopReason: string | null = null;
    // Tool calls in progress, by content block index.
    const toolCalls = new Map<number, string>();

    const handle = function* (event: ClaudeEvent): Generator<AGUIEvent> {
      switch (event.type) {
        case "message_start":
          messageId = event.message?.id ?? `msg_${Date.now()}`;
          yield { type: EventType.TEXT_MESSAGE_START, messageId, role: "assistant" } as AGUIEvent;
          break;
        case "content_block_start": {
          const block = event.content_block;
          if ((block?.type === "mcp_tool_use" || block?.type === "server_tool_use") && block.id && event.index !== undefined) {
            toolCalls.set(event.index, block.id);
            const toolCallName = block.server_name ? `${block.server_name}: ${block.name}` : toolLabel(block.name);
            yield { type: EventType.TOOL_CALL_START, toolCallId: block.id, toolCallName, parentMessageId: messageId } as AGUIEvent;
            const input = block.input && Object.keys(block.input).length ? JSON.stringify(block.input) : "";
            if (input) yield { type: EventType.TOOL_CALL_ARGS, toolCallId: block.id, delta: input } as AGUIEvent;
          } else if (block?.type?.endsWith("_tool_result") && block.tool_use_id) {
            const content = block.type === "mcp_tool_result" ? resultText(block.content) : serverResultText(block);
            const failed = block.is_error || isServerError(block);
            yield {
              type: EventType.TOOL_CALL_RESULT,
              messageId: `${block.tool_use_id}_result`,
              toolCallId: block.tool_use_id,
              role: "tool",
              content,
              ...(failed ? { isError: true, error: content || "The tool failed." } : {}),
            } as AGUIEvent;
          }
          break;
        }
        case "content_block_delta": {
          const toolCallId = event.index !== undefined ? toolCalls.get(event.index) : undefined;
          if (event.delta?.type === "text_delta" && event.delta.text) {
            yield { type: EventType.TEXT_MESSAGE_CONTENT, messageId, delta: event.delta.text } as AGUIEvent;
          } else if (toolCallId && event.delta?.type === "input_json_delta" && event.delta.partial_json) {
            yield { type: EventType.TOOL_CALL_ARGS, toolCallId, delta: event.delta.partial_json } as AGUIEvent;
          }
          break;
        }
        case "content_block_stop": {
          const toolCallId = event.index !== undefined ? toolCalls.get(event.index) : undefined;
          if (toolCallId) {
            toolCalls.delete(event.index!);
            yield { type: EventType.TOOL_CALL_END, toolCallId } as AGUIEvent;
          }
          break;
        }
        case "message_delta":
          stopReason = event.delta?.stop_reason ?? stopReason;
          break;
        case "message_stop":
          yield { type: EventType.TEXT_MESSAGE_END, messageId } as AGUIEvent;
          if (stopReason === "max_tokens") {
            yield { type: EventType.RUN_ERROR, message: "The answer was cut off. Try a shorter request." } as AGUIEvent;
          } else if (stopReason === "pause_turn") {
            yield { type: EventType.RUN_ERROR, message: "The answer took too many steps and stopped early. Try a narrower question." } as AGUIEvent;
          } else if (stopReason === "refusal") {
            yield { type: EventType.RUN_ERROR, message: "Claude declined this request." } as AGUIEvent;
          }
          break;
        case "error":
          yield { type: EventType.RUN_ERROR, message: event.error?.message ?? "Claude: the answer failed." } as AGUIEvent;
          break;
      }
    };

    while (true) {
      const { done, value } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = done ? "" : (lines.pop() ?? "");
      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        let event: ClaudeEvent;
        try {
          event = JSON.parse(line.slice(6));
        } catch {
          continue; // a malformed line is skipped, not fatal
        }
        yield* handle(event);
      }
      if (done) break;
    }
  },
});

// A tool's result can be long; the page shows the start of it.
const MAX_RESULT_CHARS = 4000;

/** An MCP tool result's text, for the timeline (images are named, not shown). */
function resultText(content: string | Array<{ type?: string; text?: string }> | undefined): string {
  const text =
    typeof content === "string"
      ? content
      : (content ?? []).map((part) => (part.type === "text" ? (part.text ?? "") : `[${part.type ?? "content"}]`)).join("\n");
  return text.length > MAX_RESULT_CHARS ? `${text.slice(0, MAX_RESULT_CHARS)}…` : text;
}

/** How the timeline names Anthropic's own tools. */
function toolLabel(name: string | undefined): string {
  switch (name) {
    case "web_search":
      return "Web search";
    case "web_fetch":
      return "Web fetch";
    case "code_execution":
    case "bash_code_execution":
    case "text_editor_code_execution":
      return "Code: filter results";
    default:
      return name ?? "tool";
  }
}

type ServerResult = NonNullable<ClaudeEvent["content_block"]>;
type Item = Record<string, unknown>;

/** A server tool's error code, when its result is an error. */
function errorCode(block: ServerResult): string | null {
  const content = block.content as unknown as Item | undefined;
  if (!content || Array.isArray(content) || typeof content !== "object") return null;
  return typeof content.error_code === "string" ? content.error_code : null;
}
const isServerError = (block: ServerResult) => errorCode(block) !== null;

/** A web search, web fetch or code run's result, as text for the timeline. */
function serverResultText(block: ServerResult): string {
  const code = errorCode(block);
  if (code) return `Failed: ${code.replaceAll("_", " ")}`;
  const content = block.content as unknown;
  let text = "";
  if (block.type === "web_search_tool_result" && Array.isArray(content)) {
    // Each result: its title, address and age. (The page text itself is encrypted.)
    text = (content as Item[])
      .map((r) => [r.title, r.url, r.page_age ? `updated ${r.page_age}` : ""].filter(Boolean).join("\n"))
      .join("\n\n");
    if (!text) text = "No results.";
  } else if (block.type === "web_fetch_tool_result" && content && typeof content === "object") {
    const result = content as Item;
    const doc = (result.content ?? {}) as Item;
    const source = (doc.source ?? {}) as Item;
    const body = source.type === "text" && typeof source.data === "string" ? source.data : "";
    text = [doc.title, result.url, result.retrieved_at ? `retrieved ${result.retrieved_at}` : "", body].filter(Boolean).join("\n");
  } else if (content && typeof content === "object" && !Array.isArray(content)) {
    // A code run: what it printed. Code that filters search results returns it encrypted.
    const run = content as Item;
    text =
      typeof run.type === "string" && run.type.startsWith("encrypted_")
        ? "Filtered the results. (Only Claude can read this step's output.)"
        : [run.stdout, run.stderr].filter((t) => typeof t === "string" && t).join("\n");
  }
  return text.length > MAX_RESULT_CHARS ? `${text.slice(0, MAX_RESULT_CHARS)}…` : text;
}

/** The fields of Claude's stream events this adapter reads. */
type ClaudeEvent = {
  type: string;
  index?: number;
  message?: { id?: string };
  content_block?: {
    type?: string;
    id?: string;
    name?: string;
    server_name?: string;
    input?: Record<string, unknown>;
    tool_use_id?: string;
    is_error?: boolean;
    content?: string | Array<{ type?: string; text?: string }>;
  };
  delta?: { type?: string; text?: string; partial_json?: string; stop_reason?: string | null };
  error?: { type?: string; message?: string };
};
