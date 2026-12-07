import type { ChatMessage } from '../protocol/types.js';
import { checkedFetch, endpoint, sseData, type RequestOptions } from './http.js';

export interface AnthropicClient {
  baseUrl: string;
  apiKey: string;
}

export async function* anthropicChat(client: AnthropicClient, messages: ChatMessage[], model: string, options: RequestOptions = {}): AsyncGenerator<string> {
  const system = messages.filter(message => message.role === 'system').map(message => message.content).join('\n\n');
  const response = await checkedFetch(endpoint(client.baseUrl, '/v1/messages'), {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': client.apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model, max_tokens: 4096, stream: true,
      ...(system ? { system } : {}),
      messages: messages.filter(message => message.role !== 'system').map(message => ({ role: message.role, content: message.content })),
    }),
  }, options);
  for await (const data of sseData(response)) {
    const event = JSON.parse(data) as { type?: string; delta?: { type?: string; text?: string } };
    if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta' && event.delta.text) yield event.delta.text;
  }
}

export async function anthropicListModels(client: AnthropicClient, options: RequestOptions = {}): Promise<Array<{ id: string; name: string }>> {
  const response = await checkedFetch(endpoint(client.baseUrl, '/v1/models?limit=100'), {
    headers: { 'x-api-key': client.apiKey, 'anthropic-version': '2023-06-01' },
  }, options);
  const body = await response.json() as { data?: Array<{ id: string; display_name?: string }> };
  return (body.data ?? []).map(item => ({ id: item.id, name: item.display_name ?? item.id }));
}
