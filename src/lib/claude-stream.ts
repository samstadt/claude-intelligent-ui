import { EventType, type AGUIEvent, type StreamProtocolAdapter } from "@openuidev/react-headless";

/**
 * Reads the Messages API stream that /api/chat relays (Claude's own event types:
 * message_start, content_block_delta, message_delta, message_stop, error) and turns
 * it into the events the chat interface renders. Only text is shown: thinking blocks
 * and a fallback's switch marker are skipped.
 */
export const claudeStreamAdapter = (): StreamProtocolAdapter => ({
  async *parse(response: Response): AsyncIterable<AGUIEvent> {
    const reader = response.body?.getReader();
    if (!reader) throw new Error("No response body");
    const decoder = new TextDecoder();
    let buffer = "";
    let messageId = "";
    let stopReason: string | null = null;

    const handle = function* (event: ClaudeEvent): Generator<AGUIEvent> {
      switch (event.type) {
        case "message_start":
          messageId = event.message?.id ?? `msg_${Date.now()}`;
          yield { type: EventType.TEXT_MESSAGE_START, messageId, role: "assistant" } as AGUIEvent;
          break;
        case "content_block_delta":
          if (event.delta?.type === "text_delta" && event.delta.text) {
            yield { type: EventType.TEXT_MESSAGE_CONTENT, messageId, delta: event.delta.text } as AGUIEvent;
          }
          break;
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

/** The fields of Claude's stream events this adapter reads. */
type ClaudeEvent = {
  type: string;
  message?: { id?: string };
  delta?: { type?: string; text?: string; stop_reason?: string | null };
  error?: { type?: string; message?: string };
};
