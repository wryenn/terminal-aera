import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { ULTRA_DIRECTIVE } from '../src/core/responseMode.js';
import type { ChatMessage, ResponseMode } from '../src/protocol/types.js';

const home = await mkdtemp(join(tmpdir(), 'aera-agent-'));
process.env.AERA_HOME = home;
const { getRunEvents } = await import('../src/store/runs.js');
const { runAgent } = await import('../src/core/agent.js');
const workspace = join(home, 'workspace');
await mkdir(workspace);
const env = { os: 'linux' as const, termux: false, hasDisplay: false, binaries: [], home, nodeVersion: 'v22.0.0' };
const config = { models: [], permissions: { profile: 'standard' as const } };

test('agent runs JSON tool calls, redacts persisted data, and emits run events', async () => {
  const responses = [
    '{"tool":"fs_write","args":{"path":"note.txt","content":"sk-12345678"}}',
    '{"final":"Done sk-87654321"}',
  ];
  const provider = { async *chat() { yield responses.shift()!; } };
  const run = await runAgent({
    goal: 'write sk-12345678', model: 'fake', provider, cwd: workspace, profile: 'standard', env, config,
  });
  assert.equal(run.status, 'done');
  assert.equal(run.goal, 'write [REDACTED]');
  assert.equal(run.result, 'Done [REDACTED]');
  assert.equal(await readFile(join(workspace, 'note.txt'), 'utf8'), 'sk-12345678');
  const events = await getRunEvents(run.id);
  const serialized = JSON.stringify(events);
  assert.ok(events.some(event => event.type === 'tool.call'));
  assert.ok(events.some(event => event.type === 'file.changed'));
  assert.ok(events.some(event => event.type === 'run.done'));
  assert.ok(!serialized.includes('sk-12345678'));
  assert.ok(!serialized.includes('sk-87654321'));
});

test('agent applies Ultra response mode to the prompt and provider options', async () => {
  let capturedMessages: ChatMessage[] = [];
  let capturedMode: ResponseMode | undefined;
  const provider = {
    async *chat(messages: ChatMessage[], options: { responseMode?: ResponseMode }) {
      capturedMessages = messages;
      capturedMode = options.responseMode;
      yield '{"final":"Done"}';
    },
  };
  const run = await runAgent({
    goal: 'verify the result', model: 'fake', provider, cwd: workspace, profile: 'standard', env, config,
    responseMode: 'ultra',
  });
  assert.equal(run.status, 'done');
  assert.equal(run.responseMode, 'ultra');
  assert.ok(capturedMessages[0]!.content.includes(ULTRA_DIRECTIVE));
  assert.equal(capturedMode, 'ultra');
});

test('agent retries invalid JSON at most twice, then fails', async () => {
  let calls = 0;
  const provider = { async *chat() { calls++; yield 'not json'; } };
  await assert.rejects(runAgent({
    goal: 'test', model: 'fake', provider, cwd: workspace, profile: 'standard', env, config,
  }), /Model yanıtı düzeltilemedi/);
  assert.equal(calls, 3);
});

test('agent reads and edits a file within its workspace', async () => {
  const file = join(workspace, 'editable.txt');
  await writeFile(file, 'before');
  const responses = [
    '{"tool":"fs_read","args":{"path":"editable.txt"}}',
    '{"tool":"fs_edit","args":{"path":"editable.txt","search":"before","replace":"after"}}',
    '{"final":"Dosya güncellendi"}',
  ];
  const provider = { async *chat() { yield responses.shift()!; } };
  const run = await runAgent({ goal: 'update file', model: 'fake', provider, cwd: workspace, profile: 'standard', env, config });
  assert.equal(run.status, 'done');
  assert.equal(await readFile(file, 'utf8'), 'after');
});

test('agent asks before critical tools and reports a denial to the model', async () => {
  const responses = [
    '{"tool":"shell_exec","args":{"command":"echo should-not-run"}}',
    '{"final":"İşlem yapılmadı"}',
  ];
  let approvals = 0;
  const provider = { async *chat() { yield responses.shift()!; } };
  const events: Array<{ type: string }> = [];
  const run = await runAgent({
    goal: 'do a shell action', model: 'fake', provider, cwd: workspace, profile: 'standard', env, config,
    approve: async () => { approvals++; return 'deny'; },
    onEvent: event => events.push(event),
  });
  assert.equal(run.status, 'done');
  assert.equal(approvals, 1);
  assert.ok(events.some(event => event.type === 'approval.required'));
  assert.ok(events.some(event => event.type === 'approval.resolved'));
});

test('agent auto-approves critical calls with a warning and handles cancellation', async () => {
  const responses = [
    '{"tool":"shell_exec","args":{"command":"echo approved"}}',
    '{"final":"Done"}',
  ];
  const provider = { async *chat() { yield responses.shift()!; } };
  const warnings: string[] = [];
  const approved = await runAgent({
    goal: 'run a harmless command', model: 'fake', provider, cwd: workspace, profile: 'standard', env, config,
    autoApprove: true, onWarning: message => warnings.push(message),
  });
  assert.equal(approved.status, 'done');
  assert.equal(warnings.length, 1);

  const controller = new AbortController();
  const cancellingProvider = {
    async *chat() {
      controller.abort();
      throw new DOMException('cancelled', 'AbortError');
    },
  };
  const cancelled = await runAgent({
    goal: 'cancel this run', model: 'fake', provider: cancellingProvider,
    cwd: workspace, profile: 'standard', env, config, signal: controller.signal,
  });
  assert.equal(cancelled.status, 'cancelled');
});

test('always approvals last only for the current run', async () => {
  const responses = [
    '{"tool":"shell_exec","args":{"command":"echo first"}}',
    '{"tool":"shell_exec","args":{"command":"echo second"}}',
    '{"final":"Done"}',
  ];
  const provider = { async *chat() { yield responses.shift()!; } };
  let approvals = 0;
  const run = await runAgent({
    goal: 'run two commands', model: 'fake', provider, cwd: workspace, profile: 'standard', env, config,
    approve: async () => { approvals++; return 'always'; },
  });
  assert.equal(run.status, 'done');
  assert.equal(approvals, 1);
  assert.equal('approvalAlways' in config, false);
});
