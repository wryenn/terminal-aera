import { readJson, writeJson } from './files.js';
import { storePaths } from './paths.js';

export interface AeraConfig {
  defaultModel?: string;
  responseMode?: 'normal' | 'ultra';
  activeBot?: string;
  memory?: string[];
  models?: Array<{
    id: string;
    name: string;
    provider: string;
    category: 'text' | 'image' | 'audio';
    model: string;
    baseUrl?: string;
    local?: boolean;
    keyName?: string;
  }>;
  aera?: { url?: string };
  core?: { allowedOrigins?: string[] };
  mcp?: Record<string, { command: string; args?: string[]; env?: Record<string, string> }>;
  permissions?: { profile?: 'safe' | 'standard' | 'full' };
  [key: string]: unknown;
}

const DEFAULT_CONFIG: AeraConfig = { models: [], memory: [], responseMode: 'normal', permissions: { profile: 'standard' } };

export function readConfig(): Promise<AeraConfig> {
  return readJson(storePaths.config, DEFAULT_CONFIG);
}

export async function writeConfig(config: AeraConfig): Promise<void> {
  await writeJson(storePaths.config, config);
}

export async function updateConfig(change: Partial<AeraConfig>): Promise<AeraConfig> {
  const config = { ...(await readConfig()), ...change };
  await writeConfig(config);
  return config;
}

export async function getConfigValue(path: string): Promise<unknown> {
  return path.split('.').reduce<unknown>((value, key) => {
    if (!value || typeof value !== 'object') return undefined;
    return (value as Record<string, unknown>)[key];
  }, await readConfig());
}

export async function setConfigValue(path: string, value: unknown): Promise<void> {
  const config = await readConfig();
  const keys = path.split('.');
  let target = config as Record<string, unknown>;
  for (const key of keys.slice(0, -1)) {
    target[key] = target[key] && typeof target[key] === 'object' ? target[key] : {};
    target = target[key] as Record<string, unknown>;
  }
  target[keys.at(-1)!] = value;
  await writeConfig(config);
}
