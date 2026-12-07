import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const home = await mkdtemp(join(tmpdir(), 'aera-store-test-'));
process.env.AERA_HOME = home;

const { addMemory } = await import('../src/store/memory.js');
const { saveBot } = await import('../src/store/bots.js');
const { saveSession } = await import('../src/store/history.js');
const { appendRunEvent, createRun, runDir } = await import('../src/store/runs.js');
const { getKey, maskKey, setKey } = await import('../src/store/keys.js');
const { readConfig } = await import('../src/store/config.js');
const { storePaths } = await import('../src/store/paths.js');

after(async () => rm(home, { recursive: true, force: true }));

test('response mode defaults to normal', async () => {
  assert.equal((await readConfig()).responseMode, 'normal');
});

test('stored user content redacts API keys and Bearer tokens; key file is private', async () => {
  const secret = 'sk-example1234567890';
  const bearer = 'Bearer abcdefghijklmnop';
  await addMemory(`API key=${secret}`);
  await saveBot({ name: 'test', prompt: `Use ${secret}` });
  await saveSession({ messages: [{ role: 'user', content: bearer }, { role: 'assistant', content: secret }] });
  const run = await createRun({ goal: `process ${secret}`, profile: 'standard', cwd: process.cwd() });
  await appendRunEvent({ type: 'run.failed', runId: run.id, error: bearer, at: new Date().toISOString() });

  const persisted = [
    await readFile(storePaths.memory, 'utf8'),
    await readFile(storePaths.bots, 'utf8'),
    await readFile(storePaths.history, 'utf8'),
    await readFile(join(runDir(run.id), 'run.json'), 'utf8'),
    await readFile(join(runDir(run.id), 'events.jsonl'), 'utf8'),
  ].join('\n');
  assert.equal(persisted.includes(secret), false);
  assert.equal(persisted.includes(bearer), false);
  assert.match(persisted, /\[REDACTED\]/);

  await setKey('test-provider', secret);
  assert.equal(await getKey('test-provider'), secret);
  assert.equal(maskKey(secret), 'sk-…7890');
  if (process.platform !== 'win32') {
    assert.equal((await stat(storePaths.keys)).mode & 0o777, 0o600);
  }
});
