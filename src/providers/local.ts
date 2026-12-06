import { openAIChat, openAIListModels, type ChatOptions, type ProviderClient } from './openai.js';
import type { ChatMessage } from '../protocol/types.js';
import type { RequestOptions } from './http.js';

export const LOCAL_ENDPOINTS = {
  lmstudio: 'http://127.0.0.1:1234/v1',
  llamacpp: 'http://127.0.0.1:8080/v1',
  vllm: 'http://127.0.0.1:8000/v1',
  jan: 'http://127.0.0.1:1337/v1',
} as const;

export const localChat = (client: ProviderClient, messages: ChatMessage[], options: ChatOptions) => openAIChat(client, messages, options);
export const localListModels = (client: ProviderClient, options?: RequestOptions) => openAIListModels(client, options);
