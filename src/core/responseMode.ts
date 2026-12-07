import type { ChatMessage, ResponseMode } from '../protocol/types.js';

export type { ResponseMode } from '../protocol/types.js';

export const ULTRA_DIRECTIVE = 'Yanıt Modu (Ultra): Önce sessizce derin ve çok yönlü düşün; varsayımları, uç durumları ve hataları denetle. Sonra doğrudan, eksiksiz ve gereksiz uzatma olmadan en doğru cevabı ver.';

export function applyResponseMode(messages: ChatMessage[], mode: ResponseMode): ChatMessage[] {
  if (mode !== 'ultra') return messages;
  const systemIndex = messages.findIndex(message => message.role === 'system');
  if (systemIndex < 0) return [{ role: 'system', content: ULTRA_DIRECTIVE }, ...messages];
  return messages.map((message, index) => index === systemIndex
    ? { ...message, content: message.content ? `${message.content}\n\n${ULTRA_DIRECTIVE}` : ULTRA_DIRECTIVE }
    : message);
}
