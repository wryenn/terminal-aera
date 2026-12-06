import { chmod } from 'node:fs/promises';
import { readJson, writeJson } from './files.js';
import { storePaths } from './paths.js';

type KeyRecord = Record<string, string>;

async function readKeys(): Promise<KeyRecord> {
  return readJson(storePaths.keys, {});
}

export async function setKey(name: string, key: string): Promise<void> {
  const keys = await readKeys();
  keys[name] = key;
  await writeJson(storePaths.keys, keys);
  await chmod(storePaths.keys, 0o600);
}

export async function getKey(name: string): Promise<string | undefined> {
  return (await readKeys())[name];
}

export async function removeKey(name: string): Promise<void> {
  const keys = await readKeys();
  delete keys[name];
  await writeJson(storePaths.keys, keys);
  await chmod(storePaths.keys, 0o600);
}

export function maskKey(key: string): string {
  return key.length <= 4 ? '••••' : `sk-…${key.slice(-4)}`;
}
