/**
 * Parse a Server-Sent Events stream from a ReadableStream<Uint8Array>.
 * Yields text content chunks as they arrive.
 */
export async function* parseSSEStream(
  stream: ReadableStream<Uint8Array>
): AsyncGenerator<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      // Keep the last potentially incomplete line in the buffer
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6);
          if (data === '[DONE]') return;

          try {
            const parsed = JSON.parse(data);
            // Anthropic streaming format: content_block_delta
            if (parsed.type === 'content_block_delta' && parsed.delta?.text) {
              yield parsed.delta.text;
            }
            // Simple text format fallback
            else if (parsed.text) {
              yield parsed.text;
            }
            // Raw text chunk (our custom server format)
            else if (typeof parsed === 'string') {
              yield parsed;
            }
          } catch {
            // Non-JSON data line — yield as raw text if non-empty
            if (data.trim()) {
              yield data;
            }
          }
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}
