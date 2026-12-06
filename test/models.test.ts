import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const home = await mkdtemp(join(tmpdir(), 'aera-models-'));
process.env.AERA_HOME = home;
const { writeConfig } = await import('../src/store/config.js');
const { getKey, setKey } = await import('../src/store/keys.js');
const { modelsCommand } = await import('../src/cli/commands/models.js');

test('removing a model preserves provider keys still referenced by another model', async () => {
  await writeConfig({
    models: [
      { id: 'openai:first', name: 'first', provider: 'openai', category: 'text', model: 'first', keyName: 'shared-key' },
      { id: 'openai:second', name: 'second', provider: 'openai', category: 'text', model: 'second', keyName: 'shared-key' },
      { id: 'anthropic:first', name: 'first', provider: 'anthropic', category: 'text', model: 'first' },
      { id: 'anthropic:second', name: 'second', provider: 'anthropic', category: 'text', model: 'second' },
    ],
  });
  await setKey('shared-key', 'shared-secret');
  await setKey('anthropic', 'provider-secret');

  await modelsCommand(['remove', 'openai:first'], {});
  await modelsCommand(['remove', 'anthropic:first'], {});

  assert.equal(await getKey('shared-key'), 'shared-secret');
  assert.equal(await getKey('anthropic'), 'provider-secret');
});
