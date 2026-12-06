import { readJson, writeJson } from './files.js';
import { storePaths } from './paths.js';
import { redactSecrets } from '../core/redact.js';

export interface Bot {
  name: string;
  prompt: string;
  model?: string;
}

export function listBots(): Promise<Bot[]> {
  return readJson(storePaths.bots, []);
}

export async function saveBot(bot: Bot): Promise<Bot[]> {
  const bots = (await listBots()).map(item => ({ ...item, prompt: redactSecrets(item.prompt) })).filter(item => item.name !== bot.name);
  bots.push({ ...bot, prompt: redactSecrets(bot.prompt) });
  await writeJson(storePaths.bots, bots);
  return bots;
}

export async function removeBot(name: string): Promise<Bot[]> {
  const bots = (await listBots()).filter(item => item.name !== name);
  await writeJson(storePaths.bots, bots);
  return bots;
}
