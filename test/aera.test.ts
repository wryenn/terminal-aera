import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer, type Server } from 'node:http';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { aeraChat, aeraChatOnce, aeraListModels } from '../src/providers/aera.js';

let server: Server;
let baseUrl = '';
let path = '';
let body: Record<string, unknown> | undefined;

before(async () => {
  server = createServer(async (request, response) => {
    path = request.url ?? '';
    let serialized = '';
    for await (const chunk of request) serialized += chunk.toString();
    body = serialized ? JSON.parse(serialized) as Record<string, unknown> : undefined;
    if (path === '/api/aera/models') {
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ models: [{ id: 'product-text', name: 'AERA Text' }] }));
    } else if (path === '/api/aera/chat') {
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ text: 'hello once' }));
    } else {
      response.writeHead(200, { 'content-type': 'text/event-stream' });
      response.end('data: {"delta":"hello"}\n\ndata: {"done":true}\n\n');
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  server.close();
  await once(server, 'close');
});

test('AERA adapter uses only the public model and chat contract', async () => {
  assert.deepEqual(await aeraListModels({ baseUrl }), [{ id: 'product-text', name: 'AERA Text' }]);
  assert.equal(path, '/api/aera/models');
  const deltas: string[] = [];
  for await (const delta of aeraChat({ baseUrl }, 'product-text', [{ role: 'user', content: 'ping' }])) deltas.push(delta);
  assert.equal(path, '/api/aera/chat/stream');
  assert.deepEqual(deltas, ['hello']);
  assert.deepEqual(body, { model: 'product-text', messages: [{ role: 'user', content: 'ping' }] });
  assert.ok(!('provider' in (body ?? {})));
  assert.ok(!('customEndpoint' in (body ?? {})));
});

test('AERA adapter forwards Ultra response mode to both chat APIs', async () => {
  const messages = [{ role: 'user' as const, content: 'think deeply' }];
  const deltas: string[] = [];
  for await (const delta of aeraChat({ baseUrl }, 'product-text', messages, { responseMode: 'ultra' })) deltas.push(delta);
  assert.deepEqual(deltas, ['hello']);
  assert.equal(path, '/api/aera/chat/stream');
  assert.deepEqual(body, {
    model: 'product-text',
    messages: [{ role: 'user', content: 'think deeply' }],
    responseMode: 'ultra',
  });

  assert.equal(await aeraChatOnce({ baseUrl }, 'product-text', messages, { responseMode: 'ultra' }), 'hello once');
  assert.equal(path, '/api/aera/chat');
  assert.deepEqual(body, {
    model: 'product-text',
    messages: [{ role: 'user', content: 'think deeply' }],
    responseMode: 'ultra',
  });
});

test('AERA adapter explains missing configuration', async () => {
  const previous = process.env.AERA_API_URL;
  delete process.env.AERA_API_URL;
  try {
    await assert.rejects(aeraListModels({}), /AERA_API_URL/);
  } finally {
    if (previous !== undefined) process.env.AERA_API_URL = previous;
  }
});

test('AERA catalog products can be selected without storing them as own-key models', async () => {
  const home = await mkdtemp(join(tmpdir(), 'aera-product-'));
  const previous = process.env.AERA_HOME;
  process.env.AERA_HOME = home;
  try {
    const { writeConfig } = await import('../src/store/config.js');
    const { providerFor } = await import('../src/providers/index.js');
    await writeConfig({ models: [], aera: { url: baseUrl } });
    const selected = await providerFor('aera:product-text');
    assert.equal(selected.provider.id, 'aera');
    assert.equal(selected.model, 'product-text');
    assert.deepEqual(await selected.provider.listModels(), [{ id: 'product-text', name: 'AERA Text' }]);
  } finally {
    if (previous === undefined) delete process.env.AERA_HOME;
    else process.env.AERA_HOME = previous;
    await rm(home, { recursive: true, force: true });
  }
});
