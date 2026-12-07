import type { ChatMessage, ResponseMode } from '../protocol/types.js';

export interface RequestOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  responseMode?: ResponseMode;
}

export function makeSignal(options: RequestOptions = {}): { signal: AbortSignal; dispose: () => void } {
  const timeout = AbortSignal.timeout(options.timeoutMs ?? 60_000);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  return { signal, dispose: () => {} };
}

export async function checkedFetch(url: string | URL, init: RequestInit, options: RequestOptions = {}): Promise<Response> {
  const { signal } = makeSignal(options);
  const response = await fetch(url, { ...init, signal });
  if (response.ok) return response;
  if (response.status === 401) throw new Error('Anahtar geçersiz');
  if (response.status === 429) throw new Error('Limit doldu');
  const detail = await response.text().catch(() => '');
  throw new Error(`Sağlayıcı hatası (${response.status}): ${detail.slice(0, 500) || response.statusText}`);
}

export async function* sseData(response: Response): AsyncGenerator<string> {
  if (!response.body) throw new Error('Sağlayıcı boş bir akış döndürdü');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const records = buffer.split(/\r?\n\r?\n/);
      buffer = records.pop() ?? '';
      for (const record of records) {
        const data = record.split(/\r?\n/).filter(line => line.startsWith('data:')).map(line => line.slice(5).trim()).join('\n');
        if (data && data !== '[DONE]') yield data;
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export function normalizeMessages(messages: ChatMessage[]): Array<{ role: string; content: string }> {
  return messages.map(message => ({ role: message.role === 'system' ? 'system' : message.role, content: message.content }));
}

export async function collectResponseText(response: Response): Promise<string> {
  const body = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
  return body.choices?.[0]?.message?.content ?? '';
}

export function endpoint(baseUrl: string, path: string): URL {
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return new URL(path.replace(/^\//, ''), base);
}
