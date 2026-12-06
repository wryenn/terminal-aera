import { parseArgs } from 'node:util';

const options = {
  help: { type: 'boolean', short: 'h' },
  version: { type: 'boolean', short: 'v' },
  model: { type: 'string', short: 'm' },
  bot: { type: 'string' },
  profile: { type: 'string', short: 'p' },
  cwd: { type: 'string' },
  json: { type: 'boolean' },
  'no-color': { type: 'boolean' },
  yes: { type: 'boolean', short: 'y' },
  'max-steps': { type: 'string' },
  provider: { type: 'string' },
  key: { type: 'string' },
  local: { type: 'string' },
  'base-url': { type: 'string' },
  category: { type: 'string' },
  core: { type: 'string' },
  token: { type: 'string' },
  name: { type: 'string' },
  'include-keys': { type: 'boolean' },
  run: { type: 'boolean' },
  port: { type: 'string' },
  lan: { type: 'boolean' },
} as const;

export type CliOptions = Record<string, string | boolean | string[] | undefined> & { _: string[] };

export function parseCliArgs(args: string[]): CliOptions {
  const parsed = parseArgs({ args, options, allowPositionals: true, strict: false });
  return { ...parsed.values, _: parsed.positionals } as CliOptions;
}
