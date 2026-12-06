const JSON_SECRET_PATTERN = /("(?:token|api[_-]?key|access[_-]?token|secret)"\s*:\s*)"(?:\\.|[^"\\])*"/gi;

const SECRET_PATTERNS = [
  /\bsk-[A-Za-z0-9_-]{8,}\b/g,
  /\bAIza[A-Za-z0-9_-]{20,}\b/g,
  /\b(?:gsk_|nvapi-|xai-|pplx-|hf_)[A-Za-z0-9._-]{8,}\b/g,
  /\b(?:api[_-]?key|access[_-]?token|token)\s*[:=]\s*['"]?[^\s,'"}&]+/gi,
  /\bghp_[A-Za-z0-9]{20,}\b/g,
  /\bxox[a-zA-Z]-[A-Za-z0-9-]{8,}\b/g,
  /\bBearer\s+[A-Za-z0-9._~+/-]{8,}\b/gi,
];

export function redactSecrets(value: string): string {
  const structured = value.replace(JSON_SECRET_PATTERN, '$1"[REDACTED]"');
  return SECRET_PATTERNS.reduce((text, pattern) => text.replace(pattern, '[REDACTED]'), structured);
}
