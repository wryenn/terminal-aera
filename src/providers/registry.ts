export type ProviderId =
  | 'openai' | 'openrouter' | 'anthropic' | 'google' | 'groq' | 'deepseek'
  | 'mistral' | 'together' | 'fireworks' | 'xai' | 'nvidia' | 'cerebras'
  | 'ollama' | 'lmstudio' | 'llamacpp' | 'vllm' | 'jan' | 'aera' | 'elevenlabs' | 'cohere' | 'custom';

export interface ProviderDefinition {
  id: ProviderId;
  name: string;
  baseUrl?: string;
  keyPrefixes: string[];
  protocol: 'openai' | 'anthropic' | 'gemini' | 'ollama' | 'aera';
}

export const PROVIDER_DATABASE: Record<ProviderId, ProviderDefinition> = {
  openai: { id: 'openai', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', keyPrefixes: ['sk-proj-', 'sk-'], protocol: 'openai' },
  openrouter: { id: 'openrouter', name: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', keyPrefixes: ['sk-or-'], protocol: 'openai' },
  anthropic: { id: 'anthropic', name: 'Anthropic', baseUrl: 'https://api.anthropic.com', keyPrefixes: ['sk-ant-'], protocol: 'anthropic' },
  google: { id: 'google', name: 'Google Gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', keyPrefixes: ['AIza'], protocol: 'gemini' },
  groq: { id: 'groq', name: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', keyPrefixes: ['gsk_'], protocol: 'openai' },
  deepseek: { id: 'deepseek', name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', keyPrefixes: [], protocol: 'openai' },
  mistral: { id: 'mistral', name: 'Mistral', baseUrl: 'https://api.mistral.ai/v1', keyPrefixes: [], protocol: 'openai' },
  together: { id: 'together', name: 'Together AI', baseUrl: 'https://api.together.xyz/v1', keyPrefixes: [], protocol: 'openai' },
  fireworks: { id: 'fireworks', name: 'Fireworks AI', baseUrl: 'https://api.fireworks.ai/inference/v1', keyPrefixes: [], protocol: 'openai' },
  xai: { id: 'xai', name: 'xAI', baseUrl: 'https://api.x.ai/v1', keyPrefixes: [], protocol: 'openai' },
  nvidia: { id: 'nvidia', name: 'NVIDIA', baseUrl: 'https://integrate.api.nvidia.com/v1', keyPrefixes: ['nvapi-'], protocol: 'openai' },
  cerebras: { id: 'cerebras', name: 'Cerebras', baseUrl: 'https://api.cerebras.ai/v1', keyPrefixes: [], protocol: 'openai' },
  ollama: { id: 'ollama', name: 'Ollama', baseUrl: 'http://127.0.0.1:11434', keyPrefixes: [], protocol: 'ollama' },
  lmstudio: { id: 'lmstudio', name: 'LM Studio', baseUrl: 'http://127.0.0.1:1234/v1', keyPrefixes: [], protocol: 'openai' },
  llamacpp: { id: 'llamacpp', name: 'llama.cpp', baseUrl: 'http://127.0.0.1:8080/v1', keyPrefixes: [], protocol: 'openai' },
  vllm: { id: 'vllm', name: 'vLLM', baseUrl: 'http://127.0.0.1:8000/v1', keyPrefixes: [], protocol: 'openai' },
  jan: { id: 'jan', name: 'Jan', baseUrl: 'http://127.0.0.1:1337/v1', keyPrefixes: [], protocol: 'openai' },
  aera: { id: 'aera', name: 'AERA', keyPrefixes: [], protocol: 'aera' },
  elevenlabs: { id: 'elevenlabs', name: 'ElevenLabs', baseUrl: 'https://api.elevenlabs.io/v1', keyPrefixes: [], protocol: 'openai' },
  cohere: { id: 'cohere', name: 'Cohere', baseUrl: 'https://api.cohere.com/compatibility/v1', keyPrefixes: [], protocol: 'openai' },
  custom: { id: 'custom', name: 'Özel OpenAI uyumlu', keyPrefixes: [], protocol: 'openai' },
};

export function detectProviderFromKey(key: string): { providerId: ProviderId | null; confidence: 'exact' | 'prefix' | 'none' } {
  const value = key.trim();
  if (!value) return { providerId: null, confidence: 'none' };
  const matches = (Object.values(PROVIDER_DATABASE) as ProviderDefinition[])
    .flatMap(provider => provider.keyPrefixes.map(prefix => ({ provider, prefix })))
    .filter(({ prefix }) => value.startsWith(prefix))
    .sort((a, b) => b.prefix.length - a.prefix.length);
  if (!matches.length) return { providerId: null, confidence: 'none' };
  const match = matches[0]!;
  return { providerId: match.provider.id, confidence: match.prefix === 'sk-' ? 'prefix' : 'exact' };
}

export function detectProviderFromModelName(name: string): ProviderId | null {
  const value = name.trim().toLowerCase();
  let id: ProviderId | null = null;
  if (value.includes('/')) id = 'openrouter';
  else if (/^(gpt-|o1|o3|o4|chatgpt|dall-e|gpt-image|whisper|tts-)/.test(value)) id = 'openai';
  else if (/^claude/.test(value)) id = 'anthropic';
  else if (/^(gemini|gemma|imagen|veo)/.test(value)) id = 'google';
  else if (/^deepseek/.test(value)) id = 'deepseek';
  else if (/^(mistral|codestral|pixtral|ministral)/.test(value)) id = 'mistral';
  else if (/^grok/.test(value)) id = 'xai';
  else if (/^eleven/.test(value)) id = 'elevenlabs';
  else if (/^command/.test(value)) id = 'cohere';
  return id && PROVIDER_DATABASE[id] ? id : null;
}

export function inferCategory(name: string): 'text' | 'image' | 'audio' {
  const value = name.toLowerCase();
  if (/image|dall-e|imagen|flux|stable-diffusion/.test(value)) return 'image';
  if (/whisper|tts|speech|audio|eleven/.test(value)) return 'audio';
  return 'text';
}
