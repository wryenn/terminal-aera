import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { parseCliArgs } from '../src/cli/args.js';

const entry = resolve('src/cli/index.ts');

test('CLI help exposes the required command groups', () => {
  const result = spawnSync(process.execPath, ['--import', 'tsx', entry, '--help'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  for (const command of ['models', 'agent', 'core', 'device', 'sync', 'doctor', 'history', 'update']) assert.ok(result.stdout.includes(command));
});

test('CLI status works with isolated storage and explains AERA configuration', async () => {
  const isolatedHome = await mkdtemp(join(tmpdir(), 'aera-cli-'));
  try {
    const env = { ...process.env, AERA_HOME: isolatedHome };
    delete env.AERA_API_URL;
    const isolated = spawnSync(process.execPath, ['--import', 'tsx', entry, 'status', '--json'], { encoding: 'utf8', env });
    assert.equal(isolated.status, 0, isolated.stderr);
    const status = JSON.parse(isolated.stdout) as { aera: string; models: unknown[] };
    assert.match(status.aera, /AERA_API_URL/);
    assert.deepEqual(status.models, []);
  } finally {
    await rm(isolatedHome, { recursive: true, force: true });
  }
});

test('CLI parses common options without external dependencies', () => {
  assert.deepEqual(parseCliArgs(['agent', 'task', '--profile', 'safe', '--yes']), {
    profile: 'safe', yes: true, _: ['agent', 'task'],
  });
  assert.deepEqual(parseCliArgs(['chat', 'hello', '--bot', 'concise']), {
    bot: 'concise', _: ['chat', 'hello'],
  });
});
