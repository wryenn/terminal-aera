#!/usr/bin/env node
import { parseCliArgs } from './args.js';
import type { CliOptions } from './commands/index.js';
import { dispatchCommand } from './commands/index.js';
import { startTui } from './tui.js';
import { setNoColor } from './render.js';
import { banner, CLI_VERSION } from './banner.js';
import { resolve } from 'node:path';
import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { redactSecrets } from '../core/redact.js';

export const HELP_TEXT = `aera — local-first AI agent (web · terminal · Termux)

Kullanım: aera [komut] [seçenekler]
          aera                      İnteraktif TUI'yi açar
          aera "soru"               Tek seferlik yanıt (stdout'a)

Komutlar:
  chat [mesaj]              Sohbet (TUI veya tek mesaj); --model, --bot, --json, --ultra
  agent <hedef>             Otonom görev başlatır; --profile safe|standard|full, --yes, --cwd, --max-steps, --ultra
  run <hedef> [--ultra]     Agent görevi başlatır; list|show|watch|approve|deny|cancel|rollback ile yönetir
  tools [list|info <ad>]    Bu ortamda açık tool'lar ve neden açık/kapalı
  models list|add|remove|test|default
  bots list|create|use|remove
  history [list|show <id>]
  memory list|add|forget|export
  config get|set|edit|path (set ultra on|off)
  core start|stop|status|logs|serve
  sync export|import|status
  status                    Ortam, yetenek seviyesi, Core, modeller
  doctor                    Kurulum ve izin sorunlarını teşhis eder
  update                    Güncelleme komutunu gösterir/çalıştırır

Genel seçenekler:
  -m, --model <ad>    -p, --profile <profil>    --cwd <klasör>
  --json              --no-color                -y, --yes              --ultra
  --provider <id> --key <anahtar> --category text|image|audio --base-url <url>
  --local ollama|lmstudio|llamacpp|vllm|jan --include-keys
  -v, --version       -h, --help`;

const COMMANDS = new Set([
  'chat', 'agent', 'run', 'tools', 'models', 'bots', 'history', 'memory', 'config', 'core',
  'sync', 'status', 'doctor', 'update',
]);

async function stdinText(): Promise<string> {
  let text = '';
  for await (const chunk of process.stdin) text += chunk.toString();
  return text;
}

export async function main(argv = process.argv.slice(2)): Promise<void> {
  const parsed = parseCliArgs(argv);
  if (parsed._[0] === 'device') {
    throw new Error('`aera device` kaldırıldı: telefon↔PC eşleştirmesi yok. Telefonda web ya da Termux kullanın.');
  }
  const options = parsed as CliOptions & { __stdin?: string };
  const tuiOptions = {
    model: typeof options.model === 'string' ? options.model : undefined,
    bot: typeof options.bot === 'string' ? options.bot : undefined,
    profile: typeof options.profile === 'string' ? options.profile : undefined,
    yes: Boolean(options.yes),
    cwd: typeof options.cwd === 'string' ? options.cwd : undefined,
    ultra: Boolean(options.ultra),
  };
  setNoColor(Boolean(options['no-color']));
  if (options.help || options._[0] === 'help') {
    if (!options.json) process.stdout.write(`${banner()}\n`);
    process.stdout.write(`${HELP_TEXT}\n`);
    return;
  }
  if (options.version) {
    process.stdout.write(`${CLI_VERSION}\n`);
    return;
  }
  if (!options._.length) {
    if (!process.stdin.isTTY) {
      options.__stdin = await stdinText();
      await dispatchCommand('chat', ['Bu girdiyi incele ve özetle.'], options);
      return;
    }
    await startTui(tuiOptions);
    return;
  }
  const [first, ...rest] = options._;
  const command = COMMANDS.has(first!) ? first! : 'chat';
  const args = command === 'chat' && first !== 'chat' ? [first!, ...rest] : rest;
  if (command === 'chat' && !args.length && process.stdin.isTTY) {
    await startTui(tuiOptions);
    return;
  }
  if (command === 'chat' && !process.stdin.isTTY) options.__stdin = await stdinText();
  await dispatchCommand(command, args, options);
}

let entryPath: string | undefined;
if (process.argv[1]) {
  try {
    entryPath = realpathSync(process.argv[1]);
  } catch {
    entryPath = resolve(process.argv[1]);
  }
}

if (entryPath && import.meta.url === pathToFileURL(entryPath).href) {
  process.stdout.on('error', error => {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'EPIPE' || code === 'ERR_STREAM_DESTROYED') return;
    throw error;
  });
  main().catch(error => {
    process.stderr.write(`Hata: ${redactSecrets((error as Error).message)}\n`);
    process.exitCode = 1;
  });
}
