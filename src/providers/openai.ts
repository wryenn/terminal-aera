import type { ChatMessage } from '../protocol/types.js';
import { checkedFetch, endpoint, normalizeMessages, sseData, type RequestOptions } from './http.js';

export interface ChatOptions extends RequestOptions {
  model: string;
  temperature?: number;
}

export interface ProviderClient {
  id: string;
  baseUrl: string;
  apiKey?: string;
}

export async function* openAIChat(client: ProviderClient, messages: ChatMessage[], options: ChatOptions): AsyncGenerator<string> {
  const response = await checkedFetch(endpoint(client.baseUrl, '/chat/completions'), {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(client.apiKey ? { authorization: `Bearer ${client.apiKey}` } : {}),
    },
    body: JSON.stringify({
      model: options.model,
      messages: normalizeMessages(messages),
      stream: true,
      ...(options.temperature === undefined ? {} : { temperature: options.temperature }),
    }),
  }, options);
  for await (const data of sseData(response)) {
    const event = JSON.parse(data) as { choices?: Array<{ delta?: { content?: string } }> };
    const text = event.choices?.[0]?.delta?.content;
    if (text) yield text;
  }
}

export async function openAIListModels(client: ProviderClient, options: RequestOptions = {}): Promise<Array<{ id: string; name: string }>> {
  const response = await checkedFetch(endpoint(client.baseUrl, '/models'), {
    headers: client.apiKey ? { authorization: `Bearer ${client.apiKey}` } : {},
  }, options);
  const body = await response.json() as { data?: Array<{ id: string; name?: string }> };
  return (body.data ?? []).map(item => ({ id: item.id, name: item.name ?? item.id }));
}
