import assert from 'node:assert/strict';
import { mkdtemp, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const home = await mkdtemp(join(tmpdir(), 'aera-permissions-'));
process.env.AERA_HOME = home;
const { canUseTool, isCritical, resolveWorkspacePath } = await import('../src/core/permissions.js');
const workspace = join(home, 'workspace');
await mkdir(workspace);

test('safe and standard profiles enforce workspace boundaries', async () => {
  assert.equal((await resolveWorkspacePath('note.txt', workspace, 'safe', true)), join(workspace, 'note.txt'));
  await assert.rejects(resolveWorkspacePath('../outside.txt', workspace, 'standard'), /dışına erişim/);
  assert.equal(await resolveWorkspacePath('../outside.txt', workspace, 'full'), resolve(workspace, '../outside.txt'));
});

test('writes to keys.json are denied even in full profile', async () => {
  await assert.rejects(resolveWorkspacePath('../keys.json', workspace, 'full', true), /Anahtar dosyasına yazılamaz/);
});

test('safe profile allows only declared read-only tools; MCP tools require approval', () => {
  assert.deepEqual(canUseTool('fs_read', 'safe'), { enabled: true });
  assert.deepEqual(canUseTool('browser_open', 'safe'), { enabled: true });
  assert.equal(canUseTool('fs_write', 'safe').enabled, false);
  assert.equal(isCritical('shell_exec'), true);
  assert.equal(isCritical('mcp_calendar_create'), true);
});
