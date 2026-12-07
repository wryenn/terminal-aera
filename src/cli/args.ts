import { parseArgs } from 'node:util';

const options = {
  help: { type: 'boolean', short: 'h' },
  version: { type: 'boolean', short: 'v' },
  model: { type: 'string', short: 'm' },
  bot: { type: 'string' },
  profile: { type: 'string', short: 'p' },
  cwd: { type: 'string' },
  json: { type: 'boolean' },
  ultra: { type: 'boolean' },
  'no-color': { type: 'boolean' },
  yes: { type: 'boolean', short: 'y' },
  'max-steps': { type: 'string' },
  provider: { type: 'string' },
  key: { type: 'string' },
  local: { type: 'string' },
  'base-url': { type: 'string' },
  category: { type: 'string' },
  'include-keys': { type: 'boolean' },
  run: { type: 'boolean' },
  port: { type: 'string' },
} as const;

export type CliOptions = Record<string, string | boolean | string[] | undefined> & { _: string[] };

export function parseCliArgs(args: string[]): CliOptions {
  const parsed = parseArgs({ args, options, allowPositionals: true, strict: false });
  const separator = args.indexOf('--');
  const optionArgs = separator < 0 ? args : args.slice(0, separator);
  if (parsed.positionals[0] !== 'device' && optionArgs.some(argument => /^--(?:core|token|lan)(?:=|$)/.test(argument))) {
    throw new Error('--core/--token/--lan kaldırıldı: Core yalnız bu bilgisayarda (127.0.0.1) çalışır.');
  }
  return { ...parsed.values, _: parsed.positionals } as CliOptions;
}
