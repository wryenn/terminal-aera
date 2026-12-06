import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer, type Server } from 'node:http';
import { once } from 'node:events';
import { detectProviderFromKey, detectProviderFromModelName, inferCategory } from '../src/providers/registry.js';
import { openAIChat, openAIListModels } from '../src/providers/openai.js';

test('provider detection recognizes keys and model families', () => {
  assert.deepEqual(detectProviderFromKey('sk-proj-example'), { providerId: 'openai', confidence: 'exact' });
  assert.deepEqual(detectProviderFromKey('sk-example'), { providerId: 'openai', confidence: 'prefix' });
  assert.deepEqual(detectProviderFromKey('sk-or-v1-example'), { providerId: 'openrouter', confidence: 'exact' });
  assert.deepEqual(detectProviderFromKey('sk-ant-example'), { providerId: 'anthropic', confidence: 'exact' });
  assert.deepEqual(detectProviderFromKey(`AIza${'a'.repeat(24)}`), { providerId: 'google', confidence: 'exact' });
  assert.deepEqual(detectProviderFromKey('gsk_example'), { providerId: 'groq', confidence: 'exact' });
  assert.equal(detectProviderFromModelName('gpt-4o'), 'openai');
  assert.equal(detectProviderFromModelName('claude-3-5-sonnet'), 'anthropic');
  assert.equal(detectProviderFromModelName('gemini-2.5-flash'), 'google');
  assert.equal(detectProviderFromModelName('openai/gpt-4o'), 'openrouter');
  assert.equal(detectProviderFromModelName('deepseek-chat'), 'deepseek');
  assert.equal(detectProviderFromModelName('grok-2'), 'xai');
  assert.equal(detectProviderFromModelName('eleven_turbo_v2_5'), 'elevenlabs');
  assert.equal(detectProviderFromModelName('command-r-plus'), 'cohere');
  assert.equal(detectProviderFromModelName('unknown-model'), null);
  assert.equal(detectProviderFromModelName('o1-preview'), 'openai');
  assert.equal(inferCategory('gpt-image-1'), 'image');
  assert.equal(inferCategory('whisper-large-v3'), 'audio');
});

let server: Server;
let baseUrl = '';
let requestBody: Record<string, unknown> | undefined;
let responseStatus = 200;

before(async () => {
  server = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk.toString();
    requestBody = body ? JSON.parse(body) as Record<string, unknown> : undefined;
    const url = request.url ?? '';
    const isOllamaChat = url === '/api/chat';
    response.writeHead(responseStatus, { 'content-type': isOllamaChat ? 'application/x-ndjson' : url.includes('/v1/chat') ? 'text/event-stream' : 'application/json' });
    if (isOllamaChat) response.end(JSON.stringify({ message: { content: 'local' } }));
    else if (url === '/api/tags') response.end(JSON.stringify({ models: [{ name: 'tiny:latest', model: 'tiny:latest' }] }));
    else if (url.includes('/v1/chat')) response.end('data: {"choices":[{"delta":{"content":"hello"}}]}\n\ndata: [DONE]\n\n');
    else response.end(JSON.stringify({ data: [{ id: 'fake-model' }] }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  baseUrl = `http://127.0.0.1:${address.port}/v1`;
});

after(async () => {
  server.close();
  await once(server, 'close');
});

test('OpenAI-compatible adapter streams through a fake local server', async () => {
  const output: string[] = [];
  for await (const delta of openAIChat({ id: 'custom', baseUrl }, [{ role: 'user', content: 'ping' }], { model: 'fake-model' })) output.push(delta);
  assert.deepEqual(output, ['hello']);
  assert.equal(requestBody?.model, 'fake-model');
  assert.equal(requestBody?.stream, true);
  assert.deepEqual(requestBody?.messages, [{ role: 'user', content: 'ping' }]);
  assert.deepEqual(await openAIListModels({ id: 'custom', baseUrl }), [{ id: 'fake-model', name: 'fake-model' }]);
});

test('Ollama adapter reads a final NDJSON record without a trailing newline', async () => {
  const { ollamaChat, ollamaListModels } = await import('../src/providers/ollama.js');
  const chunks: string[] = [];
  for await (const delta of ollamaChat({ baseUrl: baseUrl.replace(/\/v1$/, '') }, [{ role: 'user', content: 'ping' }], 'tiny')) chunks.push(delta);
  assert.deepEqual(chunks, ['local']);
  assert.deepEqual(await ollamaListModels({ baseUrl: baseUrl.replace(/\/v1$/, '') }), [{ id: 'tiny:latest', name: 'tiny:latest' }]);
});

test('provider requests honor an already-aborted signal', async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(openAIListModels({ id: 'custom', baseUrl }, { signal: controller.signal }), { name: 'AbortError' });
});

test('provider status errors are readable Turkish messages', async () => {
  responseStatus = 401;
  await assert.rejects(openAIListModels({ id: 'custom', baseUrl }), /Anahtar geçersiz/);
  responseStatus = 429;
  await assert.rejects(openAIListModels({ id: 'custom', baseUrl }), /Limit doldu/);
  responseStatus = 200;
});
