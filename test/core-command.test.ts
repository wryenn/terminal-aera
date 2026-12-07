import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const home = await mkdtemp(join(tmpdir(), 'aera-core-command-'));
process.env.AERA_HOME = home;
const { ensureCoreCredentials } = await import('../src/daemon/server.js');
const { persistCorePort } = await import('../src/cli/commands/core.js');
const { storePaths } = await import('../src/store/paths.js');

test('custom Core ports are persisted with the existing credentials', async () => {
  const credentials = await ensureCoreCredentials();

  await persistCorePort(8123);

  assert.deepEqual(JSON.parse(await readFile(storePaths.core, 'utf8')), { ...credentials, port: 8123 });
});
