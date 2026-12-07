import type { ChatMessage } from '../../protocol/types.js';
import { readConfig } from '../../store/config.js';
import { listBots } from '../../store/bots.js';
import { listMemory } from '../../store/memory.js';
import { saveSession } from '../../store/history.js';
import { providerFor } from '../../providers/index.js';
import { redactSecrets } from '../../core/redact.js';
import { applyResponseMode } from '../../core/responseMode.js';
import type { ResponseMode } from '../../protocol/types.js';
import { gray, highlightCodeFences } from '../render.js';

export interface ChatOptions {
  model?: string;
  responseMode?: ResponseMode;
  bot?: string;
  context?: string;
  json?: boolean;
  messages?: ChatMessage[];
  sessionId?: string;
  signal?: AbortSignal;
}

export async function chatOnce(prompt: string, options: ChatOptions = {}): Promise<string> {
  const config = await readConfig();
  const botName = options.bot ?? config.activeBot;
  const bot = botName ? (await listBots()).find(item => item.name === botName) : undefined;
  const selected = options.model ?? bot?.model ?? config.defaultModel;
  const { provider, model } = await providerFor(selected);
  const memory = (await listMemory()).slice(-20);
  const messages: ChatMessage[] = options.messages ? [...options.messages] : [];
  if (!messages.length) {
    messages.push({
      role: 'system',
      content: [
        bot?.prompt,
        memory.length ? `Kullanıcı belleği:\n${memory.join('\n')}` : '',
      ].filter(Boolean).join('\n\n') || 'Sen AERA terminal asistanısın. Türkçe ve açık yanıt ver.',
    });
  }
  const userContent = [prompt, options.context ? `\n\nGirdi bağlamı:\n${options.context}` : ''].join('');
  messages.push({ role: 'user', content: userContent });
  const responseMode = options.responseMode ?? config.responseMode ?? 'normal';
  const requestMessages = applyResponseMode(messages, responseMode);
  let text = '';
  for await (const delta of provider.chat(requestMessages, { model, signal: options.signal, responseMode })) {
    text += delta;
    if (!options.json) process.stdout.write(highlightCodeFences(delta));
  }
  if (!options.json) process.stdout.write('\n');
  messages.push({ role: 'assistant', content: text });
  await saveSession({
    id: options.sessionId,
    title: redactSecrets(prompt.slice(0, 60)), model,
    messages: messages.map(message => ({ ...message, content: redactSecrets(message.content) })),
  });
  if (options.json) process.stdout.write(`${JSON.stringify({ text, model })}\n`);
  return text;
}

export function chatStatusLine(model: string, profile: string): string {
  return gray(`${model} · ${profile}`);
}
