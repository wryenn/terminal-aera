import { chmod, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { readConfig, writeConfig } from '../../store/config.js';
import { readJson, writeJson } from '../../store/files.js';
import { getKey, setKey } from '../../store/keys.js';
import { listBots, saveBot } from '../../store/bots.js';
import { addMemory, listMemory } from '../../store/memory.js';
import { decryptSync, encryptSync, type SyncPayload } from '../../store/sync.js';
import { storePaths } from '../../store/paths.js';
import { readHidden } from '../approve.js';

type Flags = Record<string, string | boolean | string[] | undefined>;

async function exportFile(file: string, includeKeys: boolean): Promise<void> {
  const passphrase = await readHidden('Sync parolası:');
  if (!passphrase) throw new Error('Parola boş olamaz');
  const config = await readConfig();
  const payload: SyncPayload = {
    version: 1,
    config: { ...config, core: undefined },
    memory: await listMemory(),
    bots: await listBots(),
  };
  if (includeKeys) {
    const keys: Record<string, string> = {};
    const models = config.models ?? [];
    for (const name of new Set(models.map(model => model.keyName ?? model.provider))) {
      const key = await getKey(name);
      if (key) keys[name] = key;
    }
    payload.keys = keys;
  }
  await writeFile(resolve(file), encryptSync(payload, passphrase), { mode: 0o600 });
  await chmod(resolve(file), 0o600);
  await writeJson(storePaths.sync, { lastExport: new Date().toISOString(), file: resolve(file) });
  process.stdout.write(`Şifreli dışa aktarma tamamlandı: ${resolve(file)}\n`);
}

async function importFile(file: string): Promise<void> {
  const passphrase = await readHidden('Sync parolası:');
  if (!passphrase) throw new Error('Parola boş olamaz');
  const payload = decryptSync(await readFile(resolve(file), 'utf8'), passphrase);
  const existing = await readConfig();
  await writeConfig({ ...existing, ...payload.config, models: [...new Map([...(existing.models ?? []), ...((payload.config.models as typeof existing.models) ?? [])].map(model => [model.id, model])).values()] });
  const memory = new Set(await listMemory());
  for (const item of payload.memory) if (!memory.has(item)) await addMemory(item);
  for (const bot of payload.bots) await saveBot(bot);
  for (const [name, key] of Object.entries(payload.keys ?? {})) await setKey(name, key);
  await writeJson(storePaths.sync, { lastImport: new Date().toISOString(), file: resolve(file) });
  process.stdout.write(`İçe aktarma tamamlandı: ${resolve(file)}\n`);
}

export async function syncCommand(args: string[], flags: Flags): Promise<void> {
  const [action, file] = args;
  if (action === 'export' && file) return exportFile(file, Boolean(flags['include-keys']));
  if (action === 'import' && file) return importFile(file);
  if (action === 'status') {
    process.stdout.write(`${JSON.stringify(await readJson(storePaths.sync, {}), null, 2)}\n`);
    return;
  }
  process.stdout.write('Kullanım: aera sync export <dosya> [--include-keys] | import <dosya> | status\n');
}
