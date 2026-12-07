import type { Capability, ResponseMode, Run, RunEvent } from './types.js';

export class CoreClient {
  constructor(
    readonly baseUrl: string,
    private readonly token: string,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await this.fetcher(new URL(path, this.baseUrl), {
      ...init,
      headers: {
        authorization: `Bearer ${this.token}`,
        ...(init.body ? { 'content-type': 'application/json' } : {}),
        ...init.headers,
      },
    });
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new Error(`Core isteği başarısız (${response.status}): ${body || response.statusText}`);
    }
    return response.json() as Promise<T>;
  }

  health(): Promise<{ ok: boolean }> {
    return this.fetcher(new URL('/health', this.baseUrl)).then(response => response.json());
  }

  status(): Promise<Record<string, unknown>> {
    return this.request('/status');
  }

  capabilities(): Promise<Capability[]> {
    return this.request('/capabilities');
  }

  runs(): Promise<Run[]> {
    return this.request('/runs');
  }

  run(id: string): Promise<{ run: Run; events: RunEvent[] }> {
    return this.request(`/runs/${encodeURIComponent(id)}`);
  }

  createRun(input: { goal: string; model?: string; profile?: string; cwd?: string; responseMode?: ResponseMode }): Promise<Run> {
    return this.request('/runs', { method: 'POST', body: JSON.stringify(input) });
  }

  approve(id: string, callId: string, decision: 'approve' | 'deny' | 'always'): Promise<void> {
    return this.request(`/runs/${encodeURIComponent(id)}/approve`, {
      method: 'POST', body: JSON.stringify({ callId, decision }),
    });
  }

  cancel(id: string): Promise<void> {
    return this.request(`/runs/${encodeURIComponent(id)}/cancel`, { method: 'POST' });
  }

  rollback(id: string): Promise<void> {
    return this.request(`/runs/${encodeURIComponent(id)}/rollback`, { method: 'POST' });
  }

  async *stream(id: string, signal?: AbortSignal): AsyncGenerator<RunEvent> {
    const response = await this.fetcher(new URL(`/runs/${encodeURIComponent(id)}/stream`, this.baseUrl), {
      headers: { authorization: `Bearer ${this.token}`, accept: 'text/event-stream' }, signal,
    });
    if (!response.ok || !response.body) throw new Error(`Akış açılamadı (${response.status})`);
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
          const data = record.split('\n').find(line => line.startsWith('data:'))?.slice(5).trim();
          if (data) yield JSON.parse(data) as RunEvent;
        }
      }
    } finally {
      reader.releaseLock();
    }
  }
}
