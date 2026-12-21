import { EventType, type AGUIEvent, type StreamProtocolAdapter } from "@openuidev/react-headless";

/**
 * Reads the Messages API stream that /api/chat relays (Claude's own event types:
 * message_start, content_block_delta, message_delta, message_stop, error) and turns
 * it into the events the chat interface renders: the answer's text, and the calls Claude
 * makes to MCP servers with their results (src/lib/mcp.ts). Thinking blocks, tool
 * listings and a fallback's switch marker are skipped.
 */
export const claudeStreamAdapter = (): StreamProtocolAdapter => ({
  async *parse(response: Response): AsyncIterable<AGUIEvent> {
    const reader = response.body?.getReader();
    if (!reader) throw new Error("No response body");
    const decoder = new TextDecoder();
    let buffer = "";
    let messageId = "";
    let stopReason: string | null = null;
    // MCP tool calls in progress, by content block index.
    const toolCalls = new Map<number, string>();

    const handle = function* (event: ClaudeEvent): Generator<AGUIEvent> {
      switch (event.type) {
        case "message_start":
          messageId = event.message?.id ?? `msg_${Date.now()}`;
          yield { type: EventType.TEXT_MESSAGE_START, messageId, role: "assistant" } as AGUIEvent;
          break;
        case "content_block_start": {
          const block = event.content_block;
          if (block?.type === "mcp_tool_use" && block.id && event.index !== undefined) {
            toolCalls.set(event.index, block.id);
            const toolCallName = block.server_name ? `${block.server_name}: ${block.name}` : (block.name ?? "tool");
            yield { type: EventType.TOOL_CALL_START, toolCallId: block.id, toolCallName, parentMessageId: messageId } as AGUIEvent;
            const input = block.input && Object.keys(block.input).length ? JSON.stringify(block.input) : "";
            if (input) yield { type: EventType.TOOL_CALL_ARGS, toolCallId: block.id, delta: input } as AGUIEvent;
          } else if (block?.type === "mcp_tool_result" && block.tool_use_id) {
            const content = resultText(block.content);
            yield {
              type: EventType.TOOL_CALL_RESULT,
              messageId: `${block.tool_use_id}_result`,
              toolCallId: block.tool_use_id,
              role: "tool",
              content,
              ...(block.is_error ? { isError: true, error: content || "The tool failed." } : {}),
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
