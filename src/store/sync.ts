import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';

export interface SyncPayload {
  version: 1;
  config: Record<string, unknown>;
  memory: string[];
  bots: Array<{ name: string; prompt: string; model?: string }>;
  keys?: Record<string, string>;
}

interface SyncEnvelope {
  version: 1;
  salt: string;
  iv: string;
  tag: string;
  data: string;
}

export function encryptSync(payload: SyncPayload, passphrase: string): string {
  if (!passphrase) throw new Error('Parola boş olamaz');
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = scryptSync(passphrase, salt, 32);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(payload)), cipher.final()]);
  return JSON.stringify({
    version: 1,
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    data: encrypted.toString('base64'),
  }, null, 2);
}

export function decryptSync(serialized: string, passphrase: string): SyncPayload {
  if (!passphrase) throw new Error('Parola boş olamaz');
  const envelope = JSON.parse(serialized) as SyncEnvelope;
  if (envelope.version !== 1) throw new Error('Desteklenmeyen sync dosyası');
  const salt = Buffer.from(envelope.salt, 'base64');
  const iv = Buffer.from(envelope.iv, 'base64');
  const tag = Buffer.from(envelope.tag, 'base64');
  const data = Buffer.from(envelope.data, 'base64');
  if (salt.length !== 16 || iv.length !== 12 || tag.length !== 16) throw new Error('Geçersiz sync dosyası');
  const key = scryptSync(passphrase, salt, 32);
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const payload = JSON.parse(Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8')) as SyncPayload;
  if (payload.version !== 1 || !payload.config || !Array.isArray(payload.memory) || !Array.isArray(payload.bots)) {
    throw new Error('Geçersiz sync içeriği');
  }
  return payload;
}
