import { spawn } from 'node:child_process';
import { access, readFile, rm, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { CoreClient } from '../../protocol/client.js';
import type { RunEvent } from '../../protocol/types.js';
import { runAgent } from '../../core/agent.js';
import { detectEnvironment } from '../../core/env.js';
import { redactSecrets } from '../../core/redact.js';
import { capabilitySummary, toolDefinitions } from '../../tools/index.js';
import { providerFor } from '../../providers/index.js';
import { readConfig, setConfigValue, writeConfig } from '../../store/config.js';
import { addMemory, exportMemory, forgetMemory, listMemory } from '../../store/memory.js';
import { listBots, removeBot, saveBot } from '../../store/bots.js';
import { listSessions } from '../../store/history.js';
import { appendRunEvent, getRun, getRunEvents, listRuns } from '../../store/runs.js';
import { rollbackRun } from '../../core/checkpoints.js';
import { storePaths, AERA_HOME } from '../../store/paths.js';
import { readHidden, ask, promptApproval } from '../approve.js';
import { green, gray, red, yellow } from '../render.js';
import { chatOnce } from './chat.js';
import { modelsCommand } from './models.js';
import { coreCommand } from './core.js';
import { syncCommand } from './sync.js';

export type CliOptions = Record<string, string | boolean | string[] | undefined> & { _: string[] };

const localClients = new WeakSet<CoreClient>();

export function runCwd(client: CoreClient, cwd: string | boolean | string[] | undefined): { cwd?: string } {
  if (localClients.has(client)) return { cwd: resolve(typeof cwd === 'string' ? cwd : process.cwd()) };
  return typeof cwd === 'string' ? { cwd } : {};
}

export async function clientFor(_options: CliOptions): Promise<CoreClient | undefined> {
  try {
    const coreConfig = JSON.parse(await readFile(storePaths.core, 'utf8')) as { token: string; port?: number };
    const client = new CoreClient(`http://127.0.0.1:${coreConfig.port ?? 7788}`, coreConfig.token);
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        client.status(),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), 800); }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
    localClients.add(client);
    return client;
  } catch {
    return undefined;
  }
}

export function profileValue(value: string | boolean | string[] | undefined): 'safe' | 'standard' | 'full' | undefined {
  return value === 'safe' || value === 'full' || value === 'standard' ? value : undefined;
}

async function showStatus(jsonOutput = false): Promise<void> {
  const config = await readConfig();
  const env = await detectEnvironment();
  const profile = profileValue(config.permissions?.profile) ?? 'standard';
  const client = await clientFor({ _: [] });
  let core: unknown = 'kapalı';
  if (client) {
    try { core = await client.status(); } catch {}
  }
  const status = {
    os: env.os, node: env.nodeVersion, termux: env.termux, display: env.hasDisplay,
    profile, core, models: (config.models ?? []).map(model => ({
      name: model.name, provider: model.provider, category: model.category,
      limit: model.provider === 'aera' || /:free\b/i.test(model.model) ? '◔ limitli' : '∞ limitsiz',
    })),
    aera: config.aera?.url || process.env.AERA_API_URL
      ? 'AERA model kataloğu yapılandırılmış'
      : 'AERA modelleri için `aera.url` veya AERA_API_URL ayarlayın',
  };
  if (jsonOutput) process.stdout.write(`${JSON.stringify(status, null, 2)}\n`);
  else {
    process.stdout.write(`Ortam: ${status.os} · Node ${status.node}\n`);
    process.stdout.write(`Profil: ${profile} · Ekran: ${env.hasDisplay ? 'var' : 'yok'}\n`);
    process.stdout.write(`Core: ${typeof core === 'string' ? core : 'çalışıyor'}\n`);
    for (const model of status.models) process.stdout.write(`${model.name}  ${model.provider}  ${model.category}  ${model.limit}\n`);
    process.stdout.write(`${status.aera}\n`);
  }
}

async function runRemoteAgent(client: CoreClient, goal: string, options: CliOptions): Promise<void> {
  if (options.yes) process.stdout.write(yellow('Uyarı: `--yes` kritik araç çağrılarını otomatik onaylar.\n'));
  const run = await client.createRun({
    goal, model: typeof options.model === 'string' ? options.model : undefined,
    profile: profileValue(options.profile),
    responseMode: options.ultra ? 'ultra' : undefined,
    ...runCwd(client, options.cwd),
  });
  let result: string | undefined;
  for await (const event of client.stream(run.id)) {
    if (event.type === 'approval.required') {
      const call = event.approval;
      const decision = options.yes ? 'approve' : process.stdin.isTTY
        ? await promptApproval({ callId: call.callId, tool: call.tool, args: call.args })
        : 'deny';
      await client.approve(run.id, call.callId, decision);
    } else if (event.type === 'step') {
      process.stdout.write(gray(`Adım ${event.step}${event.thought ? `: ${event.thought}` : ''}\n`));
    } else if (event.type === 'run.done') {
      result = event.result;
    } else if (event.type === 'run.failed') {
      throw new Error(event.error);
    } else if (event.type === 'run.cancelled') {
      process.stdout.write('Görev iptal edildi.\n');
    }
  }
  const final = await client.run(run.id);
  if (options.json) process.stdout.write(`${JSON.stringify(final.run, null, 2)}\n`);
  else if (result) process.stdout.write(`${result}\n`);
}

async function runLocalAgent(goal: string, options: CliOptions): Promise<void> {
  const selected = await providerFor(typeof options.model === 'string' ? options.model : undefined);
  const controller = new AbortController();
  const onSigint = () => controller.abort();
  process.once('SIGINT', onSigint);
  try {
    const run = await runAgent({
      goal, model: selected.model, provider: selected.provider,
      responseMode: options.ultra ? 'ultra' : undefined,
      profile: profileValue(options.profile), cwd: typeof options.cwd === 'string' ? resolve(options.cwd) : process.cwd(),
      maxSteps: Number(options['max-steps'] ?? 25), autoApprove: Boolean(options.yes),
      signal: controller.signal,
      approve: process.stdin.isTTY ? promptApproval : async () => 'deny',
      onWarning: message => process.stdout.write(yellow(`${message}\n`)),
      onEvent: event => {
        if (event.type === 'step') process.stdout.write(gray(`Adım ${event.step}${event.thought ? `: ${event.thought}` : ''}\n`));
        if (event.type === 'run.done' && !options.json) process.stdout.write(`${event.result}\n`);
      },
    });
    if (options.json) process.stdout.write(`${JSON.stringify(run, null, 2)}\n`);
    if (run.status === 'failed') throw new Error(run.error ?? 'Görev başarısız');
  } finally {
    process.off('SIGINT', onSigint);
  }
}

async function watchLocalRun(id: string): Promise<void> {
  let count = 0;
  while (true) {
    const events = await getRunEvents(id);
    for (const event of events.slice(count)) {
      count++;
      if (event.type === 'step') process.stdout.write(gray(`Adım ${event.step}: ${event.thought ?? ''}\n`));
      if (event.type === 'run.done') process.stdout.write(`${event.result}\n`);
      if (event.type === 'run.failed') process.stdout.write(`${red(event.error)}\n`);
      if (event.type === 'run.cancelled') process.stdout.write('Görev iptal edildi.\n');
    }
    const run = await getRun(id);
    if (!run) throw new Error(`Run bulunamadı: ${id}`);
    if (['done', 'failed', 'cancelled'].includes(run.status)) return;
    await new Promise(resolve => setTimeout(resolve, 250));
  }
}

async function runCommand(args: string[], options: CliOptions): Promise<void> {
  const [action, ...rest] = args;
  const client = await clientFor(options);
  if (action === 'list') {
    const runs = client ? await client.runs() : await listRuns();
    process.stdout.write(options.json
      ? `${JSON.stringify(runs, null, 2)}\n`
      : `${runs.map(run => `${run.id}  ${run.status}  ${run.goal}`).join('\n') || 'Run yok.'}\n`);
    return;
  }
  const id = rest[0];
  if (!action || !id) throw new Error('Kullanım: aera run list|show|watch|approve|deny|cancel|rollback <id>');
  if (action === 'show') {
    const data = client ? await client.run(id) : { run: await getRun(id), events: await getRunEvents(id) };
    if (!data.run) throw new Error(`Run bulunamadı: ${id}`);
    process.stdout.write(`${JSON.stringify(data, null, 2)}\n`);
  } else if (action === 'watch') {
    if (client) {
      for await (const event of client.stream(id)) {
        if (event.type === 'step') process.stdout.write(gray(`Adım ${event.step}: ${event.thought ?? ''}\n`));
        if (event.type === 'run.done') process.stdout.write(`${event.result}\n`);
        if (event.type === 'run.failed') process.stdout.write(`${red(event.error)}\n`);
      }
    } else await watchLocalRun(id);
  } else if (action === 'rollback') {
    if (client) process.stdout.write(`${JSON.stringify(await client.rollback(id))}\n`);
    else {
      const restored = await rollbackRun(id);
      for (const path of restored) await appendRunEvent({ type: 'file.changed', runId: id, path, at: new Date().toISOString() });
      process.stdout.write(`Geri alınan dosyalar: ${restored.join(', ')}\n`);
    }
  } else if (action === 'cancel') {
    if (!client) throw new Error('Run iptali için Core bağlantısı gerekli');
    await client.cancel(id);
    process.stdout.write('İptal isteği gönderildi.\n');
  } else if (action === 'approve' || action === 'deny') {
    if (!client) throw new Error('Uzaktan onay için Core bağlantısı gerekli');
    const { events } = await client.run(id);
    const pending = [...events].reverse().find(event => event.type === 'approval.required'
      && !events.some(other => other.type === 'approval.resolved' && other.callId === event.approval.callId));
    if (!pending || pending.type !== 'approval.required') throw new Error('Bekleyen onay yok');
    await client.approve(id, pending.approval.callId, action === 'approve' ? 'approve' : 'deny');
    process.stdout.write('Onay gönderildi.\n');
  }
}

async function toolsCommand(args: string[], options: CliOptions): Promise<void> {
  const config = await readConfig();
  const profile = profileValue(options.profile) ?? config.permissions?.profile ?? 'standard';
  const tools = await toolDefinitions(await detectEnvironment(), profile, config);
  const [action, name] = args;
  if (action === 'info' && name) {
    const tool = tools.find(item => item.name === name);
    if (!tool) throw new Error(`Araç bulunamadı: ${name}`);
    process.stdout.write(`${JSON.stringify(tool, (key, value) => key === 'execute' ? undefined : value, 2)}\n`);
    return;
  }
  if (options.json) {
    process.stdout.write(`${JSON.stringify(capabilitySummary(profile, tools), null, 2)}\n`);
    return;
  }
  for (const tool of capabilitySummary(profile, tools)) {
    process.stdout.write(`${tool.enabled ? '●' : '○'} ${tool.name}${tool.critical ? ' [onay]' : ''}${tool.reason ? ` — ${tool.reason}` : ''}\n`);
  }
}

async function historyCommand(args: string[], jsonOutput: boolean): Promise<void> {
  const [action, id] = args;
  const sessions = await listSessions();
  if (action === 'show' && id) {
    const session = sessions.find(item => item.id === id);
    if (!session) throw new Error(`Sohbet bulunamadı: ${id}`);
    const output = JSON.stringify(session, null, 2);
    process.stdout.write(`${redactSecrets(output)}\n`);
    return;
  }
  if (action && action !== 'list') throw new Error('Kullanım: aera history [list|show <id>]');
  if (jsonOutput) {
    process.stdout.write(`${JSON.stringify(sessions.map(session => ({
      id: session.id, title: redactSecrets(session.title), model: session.model, updatedAt: session.updatedAt,
    })), null, 2)}\n`);
    return;
  }
  process.stdout.write(`${sessions.map(session => `${session.id}  ${session.updatedAt}  ${redactSecrets(session.title)}`).join('\n') || 'Sohbet geçmişi boş.'}\n`);
}

async function botsCommand(args: string[]): Promise<void> {
  const [action, ...rest] = args;
  if (!action || action === 'list') {
    for (const bot of await listBots()) process.stdout.write(`${bot.name}${bot.model ? ` · ${bot.model}` : ''}\n`);
    return;
  }
  const name = rest[0];
  if (action === 'create') {
    if (!name) throw new Error('Bot adı gerekli');
    const prompt = rest.slice(1).join(' ') || await ask('Sistem talimatı: ');
    await saveBot({ name, prompt });
    process.stdout.write(`Bot oluşturuldu: ${name}\n`);
  } else if (action === 'use') {
    if (!name || !(await listBots()).some(bot => bot.name === name)) throw new Error(`Bot bulunamadı: ${name ?? ''}`);
    await setConfigValue('activeBot', name);
    process.stdout.write(`Aktif bot: ${name}\n`);
  } else if (action === 'remove') {
    if (!name) throw new Error('Bot adı gerekli');
    await removeBot(name);
    process.stdout.write(`Bot kaldırıldı: ${name}\n`);
  }
}

async function memoryCommand(args: string[]): Promise<void> {
  const [action, ...rest] = args;
  if (!action || action === 'list') {
    process.stdout.write(`${(await listMemory()).map((item, index) => `${index + 1}. ${item}`).join('\n') || 'Bellek boş.'}\n`);
  } else if (action === 'add') {
    const fact = rest.join(' ') || await ask('Bellek notu: ');
    await addMemory(fact);
    process.stdout.write('Bellek eklendi.\n');
  } else if (action === 'forget') {
    await forgetMemory(Number(rest[0]));
    process.stdout.write('Bellek notu silindi.\n');
  } else if (action === 'export') {
    process.stdout.write(`${await exportMemory()}\n`);
  }
}

async function configCommand(args: string[]): Promise<void> {
  const [action, ...rest] = args;
  if (action === 'path') {
    process.stdout.write(`${storePaths.config}\n`);
  } else if (action === 'get') {
    const config = await readConfig();
    const path = rest.join('.');
    const value = path === 'ultra' ? (config.responseMode === 'ultra' ? 'on' : 'off')
      : path.split('.').reduce<unknown>((current, key) => current && typeof current === 'object' ? (current as Record<string, unknown>)[key] : undefined, config);
    if (path.toLowerCase().includes('token') || path.toLowerCase().includes('key')) process.stdout.write('[GİZLİ]\n');
    else process.stdout.write(`${typeof value === 'undefined' ? 'null' : JSON.stringify(value, null, 2)}\n`);
  } else if (action === 'set') {
    const path = rest[0];
    const raw = rest.slice(1).join(' ');
    if (!path || raw === '') throw new Error('Kullanım: aera config set <anahtar> <değer>');
    if (path === 'ultra') {
      const setting = raw.toLowerCase();
      if (setting !== 'on' && setting !== 'off') throw new Error('Kullanım: aera config set ultra on|off');
      await setConfigValue('responseMode', setting === 'on' ? 'ultra' : 'normal');
      process.stdout.write(`Ultra ${setting === 'on' ? 'açık' : 'kapalı'}.\n`);
      return;
    }
    let value: unknown = raw;
    try { value = JSON.parse(raw); } catch {}
    await setConfigValue(path, value);
    process.stdout.write(`${path} güncellendi.\n`);
  } else if (action === 'edit') {
    const editor = (process.env.EDITOR ?? process.env.VISUAL ?? (process.platform === 'win32' ? 'notepad' : 'vi')).split(/\s+/);
    const child = spawn(editor[0]!, [...editor.slice(1), storePaths.config], { stdio: 'inherit' });
    const exit = await new Promise<number>(resolve => child.on('close', code => resolve(code ?? 1)));
    if (exit !== 0) throw new Error(`Düzenleyici çıkış kodu ${exit}`);
  } else {
    process.stdout.write('Kullanım: aera config get|set|edit|path\n');
  }
}

async function doctorCommand(): Promise<void> {
  const env = await detectEnvironment();
  const config = await readConfig();
  const results: Array<[string, boolean, string]> = [];
  results.push(['Node.js ≥20', Number(process.versions.node.split('.')[0]) >= 20, process.version]);
  try {
    await (await import('node:fs/promises')).mkdir(AERA_HOME, { recursive: true, mode: 0o700 });
    const temp = join(AERA_HOME, `.doctor-${process.pid}`);
    await (await import('node:fs/promises')).writeFile(temp, 'ok', { mode: 0o600 });
    await rm(temp, { force: true });
    results.push(['AERA_HOME yazılabilir', true, AERA_HOME]);
  } catch (error) {
    results.push(['AERA_HOME yazılabilir', false, (error as Error).message]);
  }
  try {
    const info = await stat(storePaths.keys);
    results.push(['keys.json izinleri', (info.mode & 0o077) === 0, `0${(info.mode & 0o777).toString(8)}`]);
  } catch {
    results.push(['keys.json izinleri', true, 'henüz oluşturulmadı']);
  }
  results.push(['Termux storage', !env.termux || await access(join(env.home, 'storage')).then(() => true).catch(() => false), env.termux ? 'termux-setup-storage' : 'Termux değil']);
  results.push(['Termux:API', !env.termux || env.binaries.some(binary => binary.startsWith('termux-')), env.termux ? 'termux-api' : 'Termux değil']);
  const providers = [...new Map((config.models ?? []).map(model => [model.provider, model])).values()].slice(0, 5);
  if (!providers.length) results.push(['Sağlayıcılar', true, 'Henüz model eklenmedi']);
  for (const model of providers) {
    try {
      const { provider } = await providerFor(model.id);
      await provider.listModels({ timeoutMs: 5_000 });
      results.push([`${model.provider} erişimi`, true, model.name]);
    } catch (error) {
      results.push([`${model.provider} erişimi`, false, redactSecrets((error as Error).message)]);
    }
  }
  try {
    const packageName = 'playwright';
    await import(packageName);
    results.push(['Playwright', true, 'yüklü']);
  } catch {
    results.push(['Playwright', false, 'isteğe bağlı']);
  }
  try {
    const client = await clientFor({ _: [] });
    if (!client) throw new Error('çalışmıyor');
    await client.status();
    results.push(['Core', true, 'yanıt veriyor']);
  } catch (error) {
    results.push(['Core', false, redactSecrets((error as Error).message)]);
  }
  for (const [label, ok, detail] of results) process.stdout.write(`${ok ? green('✓') : yellow('!')} ${label}: ${detail}\n`);
}

async function updateCommand(flags: CliOptions): Promise<void> {
  const command = 'npm i -g github:wryenn/terminal-aera';
  if (!flags.run) {
    process.stdout.write(`Güncellemek için: ${command}\nRelease ikilisi: https://github.com/wryenn/terminal-aera/releases/latest\n`);
    return;
  }
  const child = spawn('npm', ['i', '-g', 'github:wryenn/terminal-aera'], { stdio: 'inherit', windowsHide: true });
  const code = await new Promise<number>(resolve => child.on('close', value => resolve(value ?? 1)));
  if (code !== 0) throw new Error(`Güncelleme başarısız (${code})`);
}

export async function dispatchCommand(command: string, args: string[], options: CliOptions): Promise<void> {
  if (command === 'chat') {
    const prompt = args.join(' ');
    const context = typeof options.__stdin === 'string' ? options.__stdin : undefined;
    await chatOnce(prompt, {
      model: typeof options.model === 'string' ? options.model : undefined,
      responseMode: options.ultra ? 'ultra' : undefined,
      bot: typeof options.bot === 'string' ? options.bot : undefined,
      context, json: Boolean(options.json),
    });
    return;
  }
  if (command === 'models') return modelsCommand(args, options);
  if (command === 'agent') {
    const goal = args.join(' ');
    if (!goal) throw new Error('Kullanım: aera agent <hedef>');
    const client = await clientFor(options);
    return client ? runRemoteAgent(client, goal, options) : runLocalAgent(goal, options);
  }
  if (command === 'run') {
    if (!args.length) return runCommand(args, options);
    if (args[0] === 'agent') return dispatchCommand('agent', args.slice(1), options);
    const [action] = args;
    const isManagementAction = action === 'list'
      ? args.length === 1
      : ['show', 'watch', 'approve', 'deny', 'cancel', 'rollback'].includes(action ?? '') && args.length === 2;
    const isMissingManagementId = ['show', 'watch', 'approve', 'deny', 'cancel', 'rollback'].includes(action ?? '') && args.length === 1;
    if (!isManagementAction && !isMissingManagementId) return dispatchCommand('agent', args, options);
    return runCommand(args, options);
  }
  if (command === 'tools') return toolsCommand(args, options);
  if (command === 'bots') return botsCommand(args);
  if (command === 'history') return historyCommand(args, Boolean(options.json));
  if (command === 'memory') return memoryCommand(args);
  if (command === 'config') return configCommand(args);
  if (command === 'core') return coreCommand(args, options);
  if (command === 'sync') return syncCommand(args, options);
  if (command === 'status') return showStatus(Boolean(options.json));
  if (command === 'doctor') return doctorCommand();
  if (command === 'update') return updateCommand(options);
  throw new Error(`Bilinmeyen komut: ${command}`);
}
