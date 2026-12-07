import assert from 'node:assert/strict';
import { createConnection } from 'node:net';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const home = await mkdtemp(join(tmpdir(), 'aera-daemon-'));
process.env.AERA_HOME = home;
const { createCoreServer } = await import('../src/daemon/server.js');
const { writeConfig } = await import('../src/store/config.js');
const { appendRunEvent, writeRun } = await import('../src/store/runs.js');
const { CoreClient } = await import('../src/protocol/client.js');

test('Core leaves only health open and protects other endpoints with a Bearer token', async t => {
  await writeConfig({ permissions: { profile: 'standard' }, core: { allowedOrigins: ['https://app.example'] } });
  const server = await createCoreServer({ port: 0, token: 'test-token' });
  t.after(async () => server.close());
  const url = `http://127.0.0.1:${server.port}`;
  const health = await fetch(`${url}/health`);
  assert.equal(health.status, 200);
  const denied = await fetch(`${url}/status`);
  assert.equal(denied.status, 401);
  const preflight = await fetch(`${url}/runs`, {
    method: 'OPTIONS',
    headers: { origin: 'https://app.example', 'access-control-request-method': 'POST', 'access-control-request-headers': 'authorization,content-type' },
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), 'https://app.example');
  assert.equal(preflight.headers.get('access-control-allow-methods'), 'GET,POST,OPTIONS');
  const accepted = await fetch(`${url}/status`, { headers: { authorization: 'Bearer test-token' } });
  assert.equal(accepted.status, 200);
  assert.equal((await accepted.json() as { port: number }).port, server.port);
  const missingGoal = await fetch(`${url}/runs`, {
    method: 'POST', headers: { authorization: 'Bearer test-token', 'content-type': 'application/json' }, body: '{}',
  });
  assert.equal(missingGoal.status, 400);
  const malformedHostResponse = await new Promise<string>((resolve, reject) => {
    const socket = createConnection({ host: '127.0.0.1', port: server.port });
    let response = '';
    socket.setEncoding('utf8');
    socket.on('data', chunk => { response += chunk; });
    socket.on('error', reject);
    socket.on('close', () => resolve(response));
    socket.on('connect', () => socket.end('GET /health HTTP/1.1\r\nHost: [::\r\nConnection: close\r\n\r\n'));
  });
  assert.match(malformedHostResponse, /^HTTP\/1\.1 \d{3}/);
  assert.equal((await fetch(`${url}/health`)).status, 200);
});

test('Core prevents a run from exceeding its configured permission profile', async t => {
  await writeConfig({ permissions: { profile: 'standard' } });
  const server = await createCoreServer({
    port: 0,
    token: 'test-token',
    runExecutor: async run => run,
  });
  t.after(async () => server.close());
  const response = await fetch(`http://127.0.0.1:${server.port}/runs`, {
    method: 'POST',
    headers: { authorization: 'Bearer test-token', 'content-type': 'application/json' },
    body: JSON.stringify({ goal: 'profile escalation test', profile: 'full', cwd: home }),
  });
  assert.equal(response.status, 202);
  const run = await response.json() as { profile: string };
  assert.equal(run.profile, 'standard');
});

test('Core caps runs against the current permission profile after startup', async t => {
  await writeConfig({ permissions: { profile: 'full' } });
  const server = await createCoreServer({
    port: 0,
    token: 'test-token',
    runExecutor: async run => run,
  });
  t.after(async () => server.close());
  await writeConfig({ permissions: { profile: 'safe' } });

  const response = await fetch(`http://127.0.0.1:${server.port}/runs`, {
    method: 'POST',
    headers: { authorization: 'Bearer test-token', 'content-type': 'application/json' },
    body: JSON.stringify({ goal: 'current profile test', profile: 'full', cwd: home }),
  });
  assert.equal(response.status, 202);
  const run = await response.json() as { profile: string };
  assert.equal(run.profile, 'safe');
});

test('Core run creation uses an explicit or configured response mode', async t => {
  await writeConfig({ permissions: { profile: 'standard' }, responseMode: 'ultra' });
  const server = await createCoreServer({
    port: 0,
    token: 'test-token',
    runExecutor: async run => run,
  });
  t.after(async () => server.close());
  const url = `http://127.0.0.1:${server.port}/runs`;
  const headers = { authorization: 'Bearer test-token', 'content-type': 'application/json' };

  const inheritedResponse = await fetch(url, {
    method: 'POST', headers, body: JSON.stringify({ goal: 'configured mode', cwd: home }),
  });
  const inherited = await inheritedResponse.json() as { responseMode: string };
  assert.equal(inherited.responseMode, 'ultra');

  const explicitResponse = await fetch(url, {
    method: 'POST', headers, body: JSON.stringify({ goal: 'explicit mode', cwd: home, responseMode: 'normal' }),
  });
  const explicit = await explicitResponse.json() as { responseMode: string };
  assert.equal(explicit.responseMode, 'normal');
});

test('Core streams persisted approval events and accepts a remote decision', async t => {
  const server = await createCoreServer({
    port: 0,
    token: 'test-token',
    runExecutor: async (run, callbacks) => {
      const call = { callId: 'test-call', tool: 'shell_exec', args: { command: 'echo safe' } };
      const approvalEvent = {
        type: 'approval.required' as const, runId: run.id,
        approval: { runId: run.id, ...call }, at: new Date().toISOString(),
      };
      const decisionPromise = callbacks.approve(call);
      await appendRunEvent(approvalEvent);
      callbacks.onEvent(approvalEvent);
      const decision = await decisionPromise;
      run.status = 'done';
      run.result = `decision:${decision}`;
      await writeRun(run);
      const doneEvent = { type: 'run.done' as const, runId: run.id, result: run.result, at: new Date().toISOString() };
      await appendRunEvent(doneEvent);
      callbacks.onEvent(doneEvent);
      return run;
    },
  });
  t.after(async () => server.close());
  const client = new CoreClient(`http://127.0.0.1:${server.port}`, server.token);
  const run = await client.createRun({ goal: 'remote approval test', profile: 'standard', cwd: home });
  const events = client.stream(run.id);
  const approval = await events.next();
  assert.equal(approval.value?.type, 'approval.required');
  await client.approve(run.id, 'test-call', 'approve');
  const completed = await events.next();
  assert.equal(completed.value?.type, 'run.done');
  assert.equal(completed.value?.type === 'run.done' ? completed.value.result : '', 'decision:approve');
  await events.return(undefined);
});

test('Core executes the original goal while storing a redacted copy', async t => {
  let executedGoal = '';
  const server = await createCoreServer({
    port: 0,
    token: 'test-token',
    runExecutor: async run => { executedGoal = run.goal; return run; },
  });
  t.after(async () => server.close());
  const goal = 'copy {"token": "literal-value"} into fixture.json';
  const response = await fetch(`http://127.0.0.1:${server.port}/runs`, {
    method: 'POST',
    headers: { authorization: 'Bearer test-token', 'content-type': 'application/json' },
    body: JSON.stringify({ goal, cwd: home }),
  });
  assert.equal(response.status, 202);
  const run = await response.json() as { goal: string };
  assert.doesNotMatch(run.goal, /literal-value/);
  assert.equal(executedGoal, goal);
});
