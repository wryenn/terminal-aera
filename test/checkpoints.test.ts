import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const home = await mkdtemp(join(tmpdir(), 'aera-checkpoints-'));
process.env.AERA_HOME = home;
const { checkpointFile, rollbackRun } = await import('../src/core/checkpoints.js');

test('rollback restores original files and removes newly created files in reverse order', async () => {
  const workspace = join(home, 'workspace');
  await mkdir(workspace);
  const original = join(workspace, 'original.txt');
  const created = join(workspace, 'created.txt');
  await writeFile(original, 'before');
  await checkpointFile('checkpoint-test', original);
  await writeFile(original, 'after');
  await checkpointFile('checkpoint-test', created);
  await writeFile(created, 'new');

  const restored = await rollbackRun('checkpoint-test');
  assert.deepEqual(restored, [created, original]);
  assert.equal(await readFile(original, 'utf8'), 'before');
  await assert.rejects(readFile(created, 'utf8'), { code: 'ENOENT' });
  await rm(home, { recursive: true, force: true });
});
