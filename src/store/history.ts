import { randomUUID } from 'node:crypto';
import type { ChatMessage } from '../protocol/types.js';
import { readJson, writeJson } from './files.js';
import { storePaths } from './paths.js';
import { redactSecrets } from '../core/redact.js';

export interface ChatSession {
  id: string;
  title: string;
  model?: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export async function saveSession(session: Partial<ChatSession> & { messages: ChatMessage[] }): Promise<ChatSession> {
  const all = (await readJson<ChatSession[]>(storePaths.history, [])).map(old => ({
    ...old,
    title: redactSecrets(old.title),
    messages: old.messages.map(message => ({ ...message, content: redactSecrets(message.content) })),
  }));
  const item: ChatSession = {
    id: session.id ?? randomUUID(),
    title: redactSecrets(session.title ?? session.messages.find(message => message.role === 'user')?.content.slice(0, 60) ?? 'Sohbet'),
    model: session.model,
    updatedAt: new Date().toISOString(),
    messages: session.messages.map(message => ({ ...message, content: redactSecrets(message.content) })),
  };
  await writeJson(storePaths.history, [item, ...all.filter(old => old.id !== item.id)].slice(0, 100));
  return item;
}

export function listSessions(): Promise<ChatSession[]> {
  return readJson(storePaths.history, []);
}
