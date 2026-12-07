import type { ChatMessage } from '../protocol/types.js';
import { checkedFetch, endpoint, sseData, type RequestOptions } from './http.js';

export interface AeraClient {
  baseUrl?: string;
}

function requiredBaseUrl(config: AeraClient): string {
  const url = config.baseUrl ?? process.env.AERA_API_URL;
  if (!url) throw new Error('AERA bağlantısı ayarlı değil. AERA_API_URL ortam değişkenini veya aera.url ayarını kullanın.');
  return url;
}

export async function aeraListModels(client: AeraClient, options: RequestOptions = {}): Promise<Array<{ id: string; name: string; description?: string }>> {
  const response = await checkedFetch(endpoint(requiredBaseUrl(client), '/api/aera/models'), {}, options);
  const body = await response.json() as { models?: Array<{ id: string; name: string; description?: string }> };
  return body.models ?? [];
}

export async function* aeraChat(client: AeraClient, model: string, messages: ChatMessage[], options: RequestOptions = {}): AsyncGenerator<string> {
  const response = await checkedFetch(endpoint(requiredBaseUrl(client), '/api/aera/chat/stream'), {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'text/event-stream' },
    body: JSON.stringify({
      model,
      messages: messages.map(message => ({ role: message.role, content: message.content })),
      ...(options.responseMode === 'ultra' ? { responseMode: 'ultra' } : {}),
    }),
  }, options);
  for await (const data of sseData(response)) {
    const event = JSON.parse(data) as { text?: string; delta?: string | { text?: string }; error?: string; code?: string; type?: string; done?: boolean };
    if (event.error) throw new Error(event.error);
    const delta = typeof event.delta === 'string' ? event.delta : event.delta?.text;
    if (delta) yield delta;
    else if (event.text && (event.type === 'delta' || event.type === undefined)) yield event.text;
  }
}

export async function aeraChatOnce(client: AeraClient, model: string, messages: ChatMessage[], options: RequestOptions = {}): Promise<string> {
  const response = await checkedFetch(endpoint(requiredBaseUrl(client), '/api/aera/chat'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      model,
      messages: messages.map(message => ({ role: message.role, content: message.content })),
      ...(options.responseMode === 'ultra' ? { responseMode: 'ultra' } : {}),
    }),
  }, options);
  const body = await response.json() as { text?: string; error?: string; code?: string };
  if (body.error) throw new Error(body.error);
  return body.text ?? '';
}
