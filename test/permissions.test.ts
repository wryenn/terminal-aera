import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, test } from 'node:test';

const home = await mkdtemp(join(tmpdir(), 'aera-permissions-'));
const projectWorkspace = await mkdtemp(join(tmpdir(), 'aera-project-'));
process.env.AERA_HOME = home;
const { canUseTool, isCritical, resolveWorkspacePath } = await import('../src/core/permissions.js');
const { fsRead, fsWrite } = await import('../src/tools/fs.js');
const { storePaths } = await import('../src/store/paths.js');
const workspace = join(home, 'workspace');
await mkdir(workspace);
after(async () => rm(projectWorkspace, { recursive: true, force: true }));

test('safe and standard profiles enforce workspace boundaries', async () => {
  assert.equal((await resolveWorkspacePath('note.txt', workspace, 'safe', true)), join(workspace, 'note.txt'));
  await assert.rejects(resolveWorkspacePath('../outside.txt', workspace, 'standard'), /dışına erişim/);
  assert.equal(await resolveWorkspacePath('../outside.txt', workspace, 'full'), resolve(workspace, '../outside.txt'));
});

test('standard profile rejects writes through dangling symlinks that point outside the workspace', {
  skip: process.platform === 'win32',
}, async () => {
  const link = join(workspace, 'dangling-outside-link');
  const outsideFile = join(projectWorkspace, 'not-created.txt');
  await symlink(outsideFile, link);

  await assert.rejects(fsWrite({ path: 'dangling-outside-link', content: 'blocked' }, {
    cwd: workspace, profile: 'standard', runId: 'dangling-symlink-test',
  }), /dışına erişim/);
  await assert.rejects(stat(outsideFile), { code: 'ENOENT' });
});

test('credential stores cannot be read or written from any permission profile', async () => {
  const stores = [
    ['../keys.json', storePaths.keys],
    ['../core.json', storePaths.core],
    ['../devices.json', storePaths.devices],
    ['../config.json', storePaths.config],
  ] as const;
  for (const [, path] of stores) await writeFile(path, 'secret');

  for (const profile of ['safe', 'standard', 'full'] as const) {
    for (const [input] of stores) {
      await assert.rejects(resolveWorkspacePath(input, workspace, profile), /AERA kimlik bilgilerine erişim engellendi/);
      await assert.rejects(resolveWorkspacePath(input, workspace, profile, true), /AERA kimlik bilgilerine erişim engellendi/);
    }
  }

  await assert.rejects(fsRead({ path: '../keys.json' }, { cwd: workspace, profile: 'full', runId: 'permission-test' }), /AERA kimlik bilgilerine erişim engellendi/);
  await assert.rejects(fsWrite({ path: '../keys.json', content: 'overwrite' }, { cwd: workspace, profile: 'full', runId: 'permission-test' }), /AERA kimlik bilgilerine erişim engellendi/);
  await assert.rejects(fsRead({ path: '../config.json' }, { cwd: workspace, profile: 'full', runId: 'permission-test' }), /AERA kimlik bilgilerine erişim engellendi/);
  await assert.rejects(fsWrite({ path: '../config.json', content: 'overwrite' }, { cwd: workspace, profile: 'full', runId: 'permission-test' }), /AERA kimlik bilgilerine erişim engellendi/);
});

test('fsWrite applies the process umask to workspace files and restrictive modes under AERA_HOME', {
  skip: process.platform === 'win32',
}, async () => {
  const umask = process.umask();
  const workspaceFile = join(projectWorkspace, 'project', 'script.js');
  await fsWrite({ path: 'project/script.js', content: 'console.log("hello")' }, {
    cwd: projectWorkspace, profile: 'standard', runId: 'workspace-mode-test',
  });
  assert.equal((await stat(workspaceFile)).mode & 0o777, 0o666 & ~umask);
  assert.equal((await stat(join(projectWorkspace, 'project'))).mode & 0o777, 0o777 & ~umask);

  const storeFile = join(home, 'private', 'note.txt');
  await fsWrite({ path: 'private/note.txt', content: 'private' }, {
    cwd: home, profile: 'full', runId: 'store-mode-test',
  });
  assert.equal((await stat(storeFile)).mode & 0o777, 0o600 & ~umask);
  assert.equal((await stat(join(home, 'private'))).mode & 0o777, 0o700 & ~umask);
});

test('safe profile allows only declared read-only tools; MCP tools require approval', () => {
  assert.deepEqual(canUseTool('fs_read', 'safe'), { enabled: true });
  assert.deepEqual(canUseTool('browser_open', 'safe'), { enabled: true });
  assert.equal(canUseTool('fs_write', 'safe').enabled, false);
  assert.equal(isCritical('shell_exec'), true);
  assert.equal(isCritical('mcp_calendar_create'), true);
});
