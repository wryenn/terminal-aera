import type { ChatMessage } from '../protocol/types.js';
import { readConfig } from '../store/config.js';
import { getKey } from '../store/keys.js';
import { PROVIDER_DATABASE, type ProviderId } from './registry.js';
import { openAIChat, openAIListModels } from './openai.js';
import { anthropicChat, anthropicListModels } from './anthropic.js';
import { geminiChat, geminiListModels } from './gemini.js';
import { ollamaChat, ollamaListModels } from './ollama.js';
import { aeraChat, aeraListModels } from './aera.js';
import { localChat, localListModels } from './local.js';
import { type RequestOptions } from './http.js';

const LOCAL_OPENAI_IDS = new Set<ProviderId>(['lmstudio', 'llamacpp', 'vllm', 'jan']);

export interface ProviderModel {
  id: string;
  name: string;
  description?: string;
}

export interface Provider {
  id: ProviderId;
  chat(messages: ChatMessage[], options: { model: string } & RequestOptions): AsyncIterable<string>;
  listModels(options?: RequestOptions): Promise<ProviderModel[]>;
}

export async function createProvider(modelName: string): Promise<{ provider: Provider; model: string }> {
  const config = await readConfig();
  const saved = config.models?.find(item => item.id === modelName || item.model === modelName || item.name === modelName);
  const aeraProduct = !saved && modelName.startsWith('aera:') ? modelName.slice('aera:'.length) : undefined;
  if (!saved && !aeraProduct) throw new Error(`Model bulunamadı: ${modelName}`);
  const id = (saved?.provider ?? 'aera') as ProviderId;
  const definition = PROVIDER_DATABASE[id];
  if (!definition) throw new Error(`Desteklenmeyen sağlayıcı: ${id}`);
  const apiKey = saved?.keyName ? await getKey(saved.keyName) : await getKey(id);
  const baseUrl = saved?.baseUrl ?? definition.baseUrl ?? config.aera?.url ?? process.env.AERA_API_URL;
  if (id === 'aera' && !baseUrl) throw new Error('AERA için `aera.url` veya AERA_API_URL yapılandırın');
  const provider: Provider = {
    id,
    chat(messages, options) {
      if (id === 'anthropic') return anthropicChat({ baseUrl: baseUrl ?? '', apiKey: apiKey ?? '' }, messages, options.model, options);
      if (id === 'google') return geminiChat({ baseUrl: baseUrl ?? '', apiKey: apiKey ?? '' }, messages, options.model, options);
      if (id === 'ollama') return ollamaChat({ baseUrl: baseUrl ?? '' }, messages, options.model, options);
      if (id === 'aera') return aeraChat({ baseUrl }, options.model, messages, options);
      if (LOCAL_OPENAI_IDS.has(id)) return localChat({ id, baseUrl: baseUrl ?? '' }, messages, options);
      return openAIChat({ id, baseUrl: baseUrl ?? '', apiKey }, messages, options);
    },
    async listModels(options) {
      if (id === 'anthropic') return anthropicListModels({ baseUrl: baseUrl ?? '', apiKey: apiKey ?? '' }, options);
      if (id === 'google') return geminiListModels({ baseUrl: baseUrl ?? '', apiKey: apiKey ?? '' }, options);
      if (id === 'ollama') return ollamaListModels({ baseUrl: baseUrl ?? '' }, options);
      if (id === 'aera') return aeraListModels({ baseUrl }, options);
      if (LOCAL_OPENAI_IDS.has(id)) return localListModels({ id, baseUrl: baseUrl ?? '' }, options);
      return openAIListModels({ id, baseUrl: baseUrl ?? '', apiKey }, options);
    },
  };
  return { provider, model: saved?.model ?? aeraProduct! };
}

export async function providerFor(modelName?: string): Promise<{ provider: Provider; model: string }> {
  const config = await readConfig();
  const selected = modelName ?? config.defaultModel ?? config.models?.[0]?.id;
  if (!selected) throw new Error('Model ayarlı değil. Önce `aera models add` çalıştırın.');
  return createProvider(selected);
}
