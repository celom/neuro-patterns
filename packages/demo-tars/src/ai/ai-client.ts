import { parseSSEStream } from './stream-parser';

export interface ChatRequestMessage {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Stream a chat completion from the local Vite dev server proxy.
 * Yields text chunks as they arrive from the AI model.
 */
export async function* streamChat(
  messages: ChatRequestMessage[],
  systemPrompt: string
): AsyncGenerator<string> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, system: systemPrompt }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Chat API error ${response.status}: ${errorText}`);
  }

  if (!response.body) {
    throw new Error('Response body is null — streaming not supported');
  }

  yield* parseSSEStream(response.body);
}
