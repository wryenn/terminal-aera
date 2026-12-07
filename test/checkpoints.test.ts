import assert from 'node:assert/strict';
import { lstat, mkdtemp, mkdir, readFile, readlink, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const home = await mkdtemp(join(tmpdir(), 'aera-checkpoints-'));
process.env.AERA_HOME = home;
const { checkpointFile, rollbackRun } = await import('../src/core/checkpoints.js');

test('rollback recreates symlinks instead of regular files', async t => {
  if (process.platform === 'win32') t.skip('Symlink creation may require elevated permissions on Windows');
  const workspace = join(home, 'symlink-workspace');
  await mkdir(workspace);
  const target = join(workspace, 'target.txt');
  const link = join(workspace, 'link.txt');
  await writeFile(target, 'target contents');
  await symlink('target.txt', link);
  await checkpointFile('checkpoint-symlink-test', link);
  await rm(link);
  await writeFile(link, 'replacement');

  await rollbackRun('checkpoint-symlink-test');

  assert.equal((await lstat(link)).isSymbolicLink(), true);
  assert.equal(await readlink(link), 'target.txt');
  assert.equal(await readFile(link, 'utf8'), 'target contents');
});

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
