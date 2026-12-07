import { randomUUID } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import type { ChatMessage, ResponseMode } from '../protocol/types.js';
import { readConfig, updateConfig } from '../store/config.js';
import { listBots } from '../store/bots.js';
import { listMemory } from '../store/memory.js';
import { listSessions } from '../store/history.js';
import { detectEnvironment } from '../core/env.js';
import { capabilitySummary, toolDefinitions } from '../tools/index.js';
import { runAgent } from '../core/agent.js';
import { providerFor } from '../providers/index.js';
import { promptApproval } from './approve.js';
import { chatOnce } from './commands/chat.js';
import { clientFor, runCwd } from './commands/index.js';
import { gray, green, yellow } from './render.js';
import { banner } from './banner.js';
import { aeraListModels } from '../providers/aera.js';
import { redactSecrets } from '../core/redact.js';

export interface TuiOptions {
  model?: string;
  bot?: string;
  profile?: string;
  yes?: boolean;
  cwd?: string;
  ultra?: boolean;
}

export async function startTui(options: TuiOptions = {}): Promise<void> {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
  let config = await readConfig();
  let model = options.model ?? config.defaultModel ?? config.models?.[0]?.id ?? '';
  let profile = options.profile === 'safe' || options.profile === 'full' || options.profile === 'standard'
    ? options.profile : config.permissions?.profile ?? 'standard';
  let responseMode: ResponseMode = options.ultra ? 'ultra' : config.responseMode ?? 'normal';
  const bots = await listBots();
  const memory = (await listMemory()).slice(-20);
  const history: ChatMessage[] = [{
    role: 'system',
    content: [
      bots.find(bot => bot.name === (options.bot ?? config.activeBot))?.prompt,
      memory.length ? `Kullanıcı belleği:\n${memory.join('\n')}` : '',
    ].filter(Boolean).join('\n\n') || 'Sen AERA terminal asistanısın. Türkçe ve açık yanıt ver.',
  }];
  let sessionId = randomUUID();
  let activeController: AbortController | undefined;
  let interrupts = 0;
  let closed = false;
  rl.on('SIGINT', () => {
    if (activeController) {
      activeController.abort();
      activeController = undefined;
      interrupts = 1;
      process.stdout.write('\nİşlem iptal edildi. Çıkmak için tekrar Ctrl+C veya /exit.\n');
      return;
    }
    interrupts++;
    if (interrupts >= 2) {
      closed = true;
      rl.close();
      process.exitCode = 130;
    } else {
      process.stdout.write('\nÇıkmak için tekrar Ctrl+C veya /exit.\n');
    }
  });

  process.stdout.write(`${banner()}\n`);
  const statusLine = () => gray(`${model || 'model yok'} · ${profile}${responseMode === 'ultra' ? ' · ultra' : ''}\n`);
  process.stdout.write(statusLine());
  try {
    while (!closed) {
      let input: string;
      try {
        input = await rl.question('aera › ');
      } catch {
        break;
      }
      const lines: string[] = [];
      while (input.endsWith('\\')) {
        lines.push(input.slice(0, -1));
        input = await rl.question('... ');
      }
      lines.push(input);
      input = lines.join('\n');
      const line = input.trim();
      if (!line) continue;
      if (line.startsWith('/')) {
        const [command, ...parts] = line.slice(1).split(/\s+/);
        const value = parts.join(' ');
        if (command === 'exit') break;
        if (command === 'help') {
          process.stdout.write('/model [ad] · /agent <hedef> · /profile · /ultra · /tools · /bot · /memory · /clear · /history · /help · /exit\n');
        } else if (command === 'clear') {
          history.splice(1);
          sessionId = randomUUID();
          process.stdout.write('Sohbet temizlendi.\n');
        } else if (command === 'model') {
          if (value) {
            let selected = config.models?.find(item => item.id === value || item.name === value);
            if (!selected) {
              const baseUrl = config.aera?.url ?? process.env.AERA_API_URL;
              if (baseUrl) {
                const products = await aeraListModels({ baseUrl }, { timeoutMs: 8_000 });
                const product = products.find(item => `aera:${item.id}` === value || item.name === value);
                if (product) selected = { id: `aera:${product.id}`, name: product.name, provider: 'aera', model: product.id, category: 'text' };
              }
            }
            if (!selected) process.stdout.write(yellow(`Model bulunamadı: ${value}\n`));
            else {
              model = selected.id;
              config = await updateConfig({ defaultModel: model });
            }
          } else {
            const entries = (config.models ?? []).map(({ id, name }) => ({ id, name }));
            const baseUrl = config.aera?.url ?? process.env.AERA_API_URL;
            if (baseUrl) {
              try {
                const products = await aeraListModels({ baseUrl }, { timeoutMs: 8_000 });
                entries.push(...products.map(item => ({ id: `aera:${item.id}`, name: item.name })));
              } catch {}
            }
            process.stdout.write(`${entries.map(item => `${item.id === model ? '● ' : '  '}${item.name}`).join('\n') || 'Model yok'}\n`);
          }
          process.stdout.write(statusLine());
        } else if (command === 'ultra') {
          responseMode = responseMode === 'ultra' ? 'normal' : 'ultra';
          config = await updateConfig({ responseMode });
          process.stdout.write(`Ultra ${responseMode === 'ultra' ? 'açık' : 'kapalı'}.\n`);
          process.stdout.write(statusLine());
        } else if (command === 'profile') {
          if (value === 'safe' || value === 'standard' || value === 'full') {
            profile = value;
            config = await updateConfig({ permissions: { profile } });
          }
          process.stdout.write(`Profil: ${profile}\n`);
        } else if (command === 'tools') {
          const env = await detectEnvironment();
          const tools = await toolDefinitions(env, profile, config);
          for (const capability of capabilitySummary(profile, tools)) {
            process.stdout.write(`${capability.enabled ? '●' : '○'} ${capability.name}${capability.reason ? ` — ${capability.reason}` : ''}\n`);
          }
        } else if (command === 'bot') {
          if (value && bots.some(bot => bot.name === value)) {
            config = await updateConfig({ activeBot: value });
            history[0]!.content = [
              bots.find(bot => bot.name === value)?.prompt,
              memory.length ? `Kullanıcı belleği:\n${memory.join('\n')}` : '',
            ].filter(Boolean).join('\n\n') || 'Sen AERA terminal asistanısın. Türkçe ve açık yanıt ver.';
            process.stdout.write(`Bot seçildi: ${value}\n`);
          } else {
            for (const bot of bots) process.stdout.write(`${bot.name}${bot.name === config.activeBot ? ' (aktif)' : ''}\n`);
          }
        } else if (command === 'memory') {
          process.stdout.write(`${memory.map((fact, index) => `${index + 1}. ${fact}`).join('\n') || 'Bellek boş.'}\n`);
        } else if (command === 'history') {
          const sessions = await listSessions();
          process.stdout.write(`${sessions.map(session => `${session.updatedAt} ${session.title}`).join('\n') || 'Geçmiş boş.'}\n`);
        } else if (command === 'agent') {
          if (!value) {
            process.stdout.write('Kullanım: /agent <hedef>\n');
            continue;
          }
          const controller = new AbortController();
          activeController = controller;
          try {
            const client = await clientFor({
              _: [],
            });
            if (client) {
              if (options.yes) process.stdout.write(yellow('Uyarı: `--yes` kritik araç çağrılarını otomatik onaylar.\n'));
              const run = await client.createRun({
                goal: value, model: model || undefined, profile, responseMode,
                ...runCwd(client, options.cwd),
              });
              try {
                for await (const event of client.stream(run.id, controller.signal)) {
                  if (event.type === 'approval.required') {
                    const approval = event.approval;
                    const decision = options.yes ? 'approve' : process.stdin.isTTY
                      ? await promptApproval({ callId: approval.callId, tool: approval.tool, args: approval.args })
                      : 'deny';
                    await client.approve(run.id, approval.callId, decision);
                  } else if (event.type === 'step') {
                    process.stdout.write(gray(`Adım ${event.step}${event.thought ? `: ${event.thought}` : ''}\n`));
                  } else if (event.type === 'run.done') {
                    process.stdout.write(`${event.result}\n`);
                  } else if (event.type === 'run.failed') {
                    throw new Error(event.error);
                  } else if (event.type === 'run.cancelled') {
                    process.stdout.write('Görev iptal edildi.\n');
                  }
                }
              } catch (error) {
                if (!controller.signal.aborted) throw error;
                await client.cancel(run.id);
              }
            } else {
              const selected = await providerFor(model || undefined);
              await runAgent({
                goal: value, model: selected.model, provider: selected.provider, profile, signal: controller.signal, responseMode,
                autoApprove: Boolean(options.yes), approve: promptApproval,
                onWarning: warning => process.stdout.write(yellow(`${warning}\n`)),
                onEvent: event => {
                  if (event.type === 'step') process.stdout.write(gray(`Adım ${event.step}${event.thought ? `: ${event.thought}` : ''}\n`));
                  if (event.type === 'run.done') process.stdout.write(`${event.result}\n`);
                },
              });
            }
          } finally {
            activeController = undefined;
          }
        } else {
          process.stdout.write(`Bilinmeyen TUI komutu: /${command}\n`);
        }
        continue;
      }
      activeController = new AbortController();
      try {
        const answer = await chatOnce(line, { model: model || undefined, messages: history, sessionId, signal: activeController.signal, responseMode });
        history.push({ role: 'user', content: line }, { role: 'assistant', content: answer });
      } catch (error) {
        process.stdout.write(`${yellow(redactSecrets((error as Error).message))}\n`);
      } finally {
        activeController = undefined;
      }
    }
  } finally {
    rl.close();
    process.stdout.write(green('Görüşmek üzere.\n'));
  }
}
