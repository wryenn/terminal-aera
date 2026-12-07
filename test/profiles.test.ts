import assert from 'node:assert/strict';
import { mkdtemp, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const home = await mkdtemp(join(tmpdir(), 'aera-profile-'));
process.env.AERA_HOME = home;
const { profileValue } = await import('../src/cli/commands/index.js');
const { runAgent } = await import('../src/core/agent.js');
const workspace = join(home, 'workspace');
await mkdir(workspace);

test('an omitted CLI profile falls back to the configured safe profile', async () => {
  const profile = profileValue(undefined);
  assert.equal(profile, undefined);
  const run = await runAgent({
    goal: 'profile fallback test',
    model: 'fake',
    provider: { async *chat() { yield '{"final":"done"}'; } },
    cwd: workspace,
    env: { os: 'linux', termux: false, hasDisplay: false, binaries: [], home, nodeVersion: 'v22.0.0' },
    config: { models: [], permissions: { profile: 'safe' } },
  });
  assert.equal(run.profile, 'safe');
});
