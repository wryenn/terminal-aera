import type { ChatMessage } from '../protocol/types.js';
import { checkedFetch, endpoint, sseData, type RequestOptions } from './http.js';

export interface GeminiClient {
  baseUrl: string;
  apiKey: string;
}

export async function* geminiChat(client: GeminiClient, messages: ChatMessage[], model: string, options: RequestOptions = {}): AsyncGenerator<string> {
  const systemInstruction = messages.find(message => message.role === 'system')?.content;
  const contents = messages.filter(message => message.role !== 'system').map(message => ({
    role: message.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: message.content }],
  }));
  const response = await checkedFetch(endpoint(client.baseUrl, `/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(client.apiKey)}`), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ contents, ...(systemInstruction ? { systemInstruction: { parts: [{ text: systemInstruction }] } } : {}) }),
  }, options);
  for await (const data of sseData(response)) {
    const event = JSON.parse(data) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    const text = event.candidates?.[0]?.content?.parts?.map(part => part.text ?? '').join('');
    if (text) yield text;
  }
}

export async function geminiListModels(client: GeminiClient, options: RequestOptions = {}): Promise<Array<{ id: string; name: string }>> {
  const response = await checkedFetch(endpoint(client.baseUrl, `/models?key=${encodeURIComponent(client.apiKey)}`), {}, options);
  const body = await response.json() as { models?: Array<{ name: string; displayName?: string }> };
  return (body.models ?? []).map(item => ({ id: item.name.replace(/^models\//, ''), name: item.displayName ?? item.name }));
}
