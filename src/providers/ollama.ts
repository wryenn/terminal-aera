import type { ChatMessage } from '../protocol/types.js';
import { checkedFetch, endpoint, type RequestOptions } from './http.js';

export interface OllamaClient {
  baseUrl: string;
}

export async function* ollamaChat(client: OllamaClient, messages: ChatMessage[], model: string, options: RequestOptions = {}): AsyncGenerator<string> {
  const response = await checkedFetch(endpoint(client.baseUrl, '/api/chat'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model, messages, stream: true }),
  }, options);
  if (!response.body) throw new Error('Ollama boş bir akış döndürdü');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line) as { message?: { content?: string } };
        if (event.message?.content) yield event.message.content;
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) {
      const event = JSON.parse(buffer) as { message?: { content?: string } };
      if (event.message?.content) yield event.message.content;
    }
  } finally {
    reader.releaseLock();
  }
}

export async function ollamaListModels(client: OllamaClient, options: RequestOptions = {}): Promise<Array<{ id: string; name: string }>> {
  const response = await checkedFetch(endpoint(client.baseUrl, '/api/tags'), {}, options);
  const body = await response.json() as { models?: Array<{ name: string; model?: string }> };
  return (body.models ?? []).map(item => ({ id: item.model ?? item.name, name: item.name }));
}
