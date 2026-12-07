import { readJson, writeJson } from './files.js';
import { storePaths } from './paths.js';
import { redactSecrets } from '../core/redact.js';

export function listMemory(): Promise<string[]> {
  return readJson(storePaths.memory, []);
}

export async function addMemory(fact: string): Promise<string[]> {
  const entries = [...(await listMemory()).map(redactSecrets), redactSecrets(fact.trim())].filter(Boolean).slice(-20);
  await writeJson(storePaths.memory, entries);
  return entries;
}

export async function forgetMemory(index: number): Promise<string[]> {
  const entries = await listMemory();
  entries.splice(index - 1, 1);
  await writeJson(storePaths.memory, entries);
  return entries;
}

export async function exportMemory(): Promise<string> {
  return (await listMemory()).join('\n');
}
