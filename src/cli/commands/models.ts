import { readConfig, writeConfig } from '../../store/config.js';
import { getKey, removeKey, setKey } from '../../store/keys.js';
import { PROVIDER_DATABASE, detectProviderFromKey, detectProviderFromModelName, inferCategory, type ProviderId } from '../../providers/registry.js';
import { anthropicListModels } from '../../providers/anthropic.js';
import { geminiListModels } from '../../providers/gemini.js';
import { ollamaListModels } from '../../providers/ollama.js';
import { openAIListModels } from '../../providers/openai.js';
import { aeraListModels } from '../../providers/aera.js';
import { ask, readHidden } from '../approve.js';
import { green, gray, yellow } from '../render.js';
import { runProcess } from '../../tools/shell.js';
import { redactSecrets } from '../../core/redact.js';

const LOCAL_BASE_URL: Partial<Record<ProviderId, string>> = {
  ollama: 'http://127.0.0.1:11434',
  lmstudio: 'http://127.0.0.1:1234/v1',
  llamacpp: 'http://127.0.0.1:8080/v1',
  vllm: 'http://127.0.0.1:8000/v1',
  jan: 'http://127.0.0.1:1337/v1',
};

type ModelChoice = { id: string; name: string; description?: string };
type Flags = Record<string, string | boolean | string[] | undefined>;

async function scanModels(provider: ProviderId, baseUrl: string, key?: string): Promise<ModelChoice[]> {
  const options = { timeoutMs: 15_000 };
  if (provider === 'aera') return aeraListModels({ baseUrl }, options);
  if (provider === 'anthropic') return anthropicListModels({ baseUrl, apiKey: key ?? '' }, options);
  if (provider === 'google') return geminiListModels({ baseUrl, apiKey: key ?? '' }, options);
  if (provider === 'ollama') return ollamaListModels({ baseUrl }, options);
  return openAIListModels({ id: provider, baseUrl, apiKey: key }, options);
}

async function chooseProvider(suggested?: ProviderId): Promise<ProviderId> {
  const entries = Object.values(PROVIDER_DATABASE).filter(provider => provider.id !== 'aera');
  process.stdout.write('Sağlayıcı seçin:\n');
  entries.forEach((provider, index) => process.stdout.write(`  ${index + 1}. ${provider.name}${provider.id === suggested ? ' (öneri)' : ''}\n`));
  const number = Number(await ask(`Seçim [${entries.findIndex(item => item.id === suggested) + 1 || 1}]: `));
  return entries[Math.max(0, Math.min(entries.length - 1, (number || entries.findIndex(item => item.id === suggested) + 1 || 1) - 1))]!.id;
}

async function saveModel(provider: ProviderId, model: string, options: { key?: string; baseUrl?: string; category?: string; local?: boolean; keyName?: string }): Promise<void> {
  const config = await readConfig();
  const definition = PROVIDER_DATABASE[provider];
  const inferredCategory = inferCategory(model);
  const category = options.category === 'image' || options.category === 'audio' ? options.category : options.category === 'text' ? 'text' : inferredCategory;
  const id = `${provider}:${model}`;
  const keyName = options.keyName ?? provider;
  if (options.key) await setKey(keyName, options.key);
  const next = (config.models ?? []).filter(item => item.id !== id);
  next.push({
    id, name: model, provider, category, model,
    baseUrl: options.baseUrl ?? definition.baseUrl,
    ...(options.local ? { local: true } : {}),
    ...(options.key || options.keyName ? { keyName } : {}),
  });
  await writeConfig({ ...config, models: next, defaultModel: config.defaultModel ?? id });
  process.stdout.write(green(`Model eklendi: ${model} (${definition.name}, ${category})\n`));
}

export async function addModel(flags: Flags): Promise<void> {
  const localId = typeof flags.local === 'string' ? flags.local as ProviderId : undefined;
  const suppliedKey = typeof flags.key === 'string' ? flags.key : undefined;
  let key = suppliedKey;
  let provider = typeof flags.provider === 'string' ? flags.provider as ProviderId : localId;
  let baseUrl = typeof flags['base-url'] === 'string' ? flags['base-url'] : undefined;
  let manualProvider = typeof flags.provider === 'string' || Boolean(localId);
  let detection = key ? detectProviderFromKey(key) : { providerId: null, confidence: 'none' as const };

  if (localId) {
    if (!LOCAL_BASE_URL[localId]) throw new Error(`Desteklenmeyen yerel sağlayıcı: ${localId}`);
    baseUrl ??= LOCAL_BASE_URL[localId]!;
  } else if (!key && !provider) {
    key = await readHidden('API anahtarını yapıştırın (ekranda gösterilmez):');
    detection = detectProviderFromKey(key);
    provider = detection.providerId ?? undefined;
  }

  if (!localId && detection.confidence === 'exact' && detection.providerId) {
    provider = detection.providerId;
    process.stdout.write(`Algılanan sağlayıcı: ${PROVIDER_DATABASE[provider].name}\n`);
  } else if (!localId && detection.confidence === 'prefix' && !manualProvider) {
    if (process.stdin.isTTY) {
      provider = await chooseProvider(detection.providerId ?? undefined);
      manualProvider = true;
    } else {
      provider = typeof flags.model === 'string' ? detectProviderFromModelName(flags.model) ?? undefined : undefined;
      if (!provider) throw new Error('Anahtar sağlayıcısı belirsiz; `--provider` veya tanınan bir `--model` belirtin');
    }
  }

  let modelName = typeof flags.model === 'string' ? flags.model : '';
  if (!provider) {
    if (!process.stdin.isTTY) throw new Error('Sağlayıcı algılanamadı; `--provider` ile belirtin');
    provider = await chooseProvider();
    manualProvider = true;
  }
  if (!PROVIDER_DATABASE[provider]) throw new Error(`Desteklenmeyen sağlayıcı: ${provider}`);
  if (!baseUrl) baseUrl = typeof flags['base-url'] === 'string' ? flags['base-url'] : PROVIDER_DATABASE[provider].baseUrl;
  if (!baseUrl && provider === 'custom' && process.stdin.isTTY) baseUrl = await ask('Özel OpenAI uyumlu base URL: ');
  if (provider === 'aera' && !baseUrl) {
    const config = await readConfig();
    baseUrl = config.aera?.url ?? process.env.AERA_API_URL;
  }
  if (!baseUrl) throw new Error(provider === 'aera'
    ? 'AERA için `aera.url` veya AERA_API_URL yapılandırın'
    : 'Bu sağlayıcı için --base-url gerekli');
  if (provider === 'custom' && !baseUrl) throw new Error('Özel sağlayıcı için --base-url gerekli');

  let models: ModelChoice[] = [];
  try {
    models = await scanModels(provider, baseUrl ?? '', key);
    if (models.length) process.stdout.write(`Bulunan modeller (${models.length}):\n${models.slice(0, 100).map((item, index) => `  ${index + 1}. ${item.name}`).join('\n')}\n`);
  } catch (error) {
    process.stdout.write(yellow(`Model listesi alınamadı: ${redactSecrets((error as Error).message)}\n`));
  }

  if (!modelName) {
    if (!process.stdin.isTTY) throw new Error('Model adı gerekli; `--model` ile belirtin');
    const typed = await ask(models.length
      ? 'Model numarası veya model adını yazın (boş bırakıp özel ad girebilirsiniz): '
      : 'Model adını yazın: ');
    const index = /^\d+$/.test(typed) ? Number(typed) - 1 : -1;
    modelName = index >= 0 && models[index] ? models[index]!.id : typed;
  }
  if (!modelName.trim()) throw new Error('Model adı gerekli');

  const inferred = detectProviderFromModelName(modelName);
  if (!localId && detection.confidence !== 'exact' && !manualProvider && inferred) {
    provider = inferred;
    baseUrl = typeof flags['base-url'] === 'string' ? flags['base-url'] : PROVIDER_DATABASE[provider].baseUrl;
  }
  const inferredCategory = inferCategory(modelName);
  let category = typeof flags.category === 'string' ? flags.category : undefined;
  if (category && !['text', 'image', 'audio'].includes(category)) throw new Error('Kategori text, image veya audio olmalı');
  if (!category && process.stdin.isTTY) {
    const selected = await ask(`Kategori [text/image/audio] (varsayılan ${inferredCategory}): `);
    if (['text', 'image', 'audio'].includes(selected)) category = selected;
  }
  await saveModel(provider, modelName.trim(), {
    key, baseUrl, category, local: Boolean(localId), keyName: key ? provider : undefined,
  });
}

function limitLabel(model: { name: string; provider: string; model: string }): string {
  return model.provider === 'aera' || /:free\b/i.test(model.model) || /:free\b/i.test(model.name) ? '◔ limitli' : '∞ limitsiz';
}

export async function modelsCommand(args: string[], flags: Flags): Promise<void> {
  const [action, ...rest] = args;
  const config = await readConfig();
  if (action === 'add') return addModel(flags);
  if (action === 'list' || !action) {
    const models = [...config.models ?? []];
    const aeraUrl = config.aera?.url ?? process.env.AERA_API_URL;
    if (aeraUrl) {
      try {
        const aeraModels = await aeraListModels({ baseUrl: aeraUrl }, { timeoutMs: 8_000 });
      models.push(...aeraModels
        .filter(model => !models.some(existing => existing.id === `aera:${model.id}`))
        .map(model => ({ id: `aera:${model.id}`, name: model.name, model: model.id, provider: 'aera', category: 'text' as const })));
      } catch {}
    }
    if (!models.length) {
      if (flags.json) {
        process.stdout.write('[]\n');
        return;
      }
      process.stdout.write('Henüz model eklenmemiş. `aera models add` çalıştırın.\n');
      return;
    }
    if (flags.json) {
      process.stdout.write(`${JSON.stringify(models.map(model => ({
        id: model.id, name: model.name, provider: model.provider, category: model.category,
        limit: limitLabel(model), default: model.id === config.defaultModel,
      })), null, 2)}\n`);
      return;
    }
    for (const model of models) {
      process.stdout.write(`${model.id === config.defaultModel ? '●' : ' '} ${model.name}  ${PROVIDER_DATABASE[model.provider as ProviderId]?.name ?? model.provider}  ${model.category}  ${limitLabel(model)}\n`);
    }
    return;
  }
  if (action === 'default') {
    const name = rest.join(' ');
    let model = (config.models ?? []).find(item => item.id === name || item.name === name);
    if (!model && name) {
      const baseUrl = config.aera?.url ?? process.env.AERA_API_URL;
      if (baseUrl) {
        const products = await aeraListModels({ baseUrl }, { timeoutMs: 8_000 });
        const product = products.find(item => `aera:${item.id}` === name || item.name === name);
        if (product) model = { id: `aera:${product.id}`, name: product.name, model: product.id, provider: 'aera', category: 'text' };
      }
    }
    if (!model) throw new Error(`Model bulunamadı: ${name}`);
    await writeConfig({ ...config, defaultModel: model.id });
    process.stdout.write(`Varsayılan model: ${model.name}\n`);
    return;
  }
  if (action === 'remove') {
    const name = rest.join(' ');
    const model = (config.models ?? []).find(item => item.id === name || item.name === name);
    if (!model) throw new Error(`Model bulunamadı: ${name}`);
    const models = config.models!.filter(item => item.id !== model.id);
    await writeConfig({ ...config, models, defaultModel: config.defaultModel === model.id ? models[0]?.id : config.defaultModel });
    const keyName = model.keyName ?? model.provider;
    if (!models.some(item => (item.keyName ?? item.provider) === keyName)) await removeKey(keyName);
    process.stdout.write(`Model kaldırıldı: ${model.name}\n`);
    return;
  }
  if (action === 'test') {
    const name = rest.join(' ') || String(flags.model ?? '');
    const model = (config.models ?? []).find(item => item.id === name || item.name === name);
    if (!model && !name.startsWith('aera:')) throw new Error(`Model bulunamadı: ${name}`);
    const { providerFor } = await import('../../providers/index.js');
    const { provider, model: selected } = await providerFor(model?.id ?? name);
    let response = '';
    for await (const delta of provider.chat([{ role: 'user', content: 'ping' }], { model: selected, timeoutMs: 20_000 })) response += delta;
    process.stdout.write(`Yanıt: ${response.slice(0, 300)}\n`);
    return;
  }
  if (action === 'add') return addModel({ ...flags, model: rest.join(' ') });
  process.stdout.write('Kullanım: aera models list|add|remove|test|default\n');
}
