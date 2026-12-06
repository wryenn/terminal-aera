import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decryptSync, encryptSync, type SyncPayload } from '../src/store/sync.js';

const payload: SyncPayload = {
  version: 1,
  config: { defaultModel: 'openai:gpt-4o' },
  memory: ['tercih: Türkçe'],
  bots: [{ name: 'yardımcı', prompt: 'Kısa yanıt ver.' }],
};

test('sync uses authenticated encryption and round-trips the payload', () => {
  const encrypted = encryptSync(payload, 'doğru at parolası');
  assert.notEqual(encrypted, encryptSync(payload, 'doğru at parolası'));
  assert.deepEqual(decryptSync(encrypted, 'doğru at parolası'), payload);
  assert.throws(() => decryptSync(encrypted, 'yanlış parola'));
});

test('sync rejects empty passphrases and malformed envelopes', () => {
  assert.throws(() => encryptSync(payload, ''), /boş olamaz/);
  assert.throws(() => decryptSync('{}', 'password'), /Desteklenmeyen sync/);
});
