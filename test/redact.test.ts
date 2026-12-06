import assert from 'node:assert/strict';
import { test } from 'node:test';
import { redactSecrets } from '../src/core/redact.js';

test('redacts JSON-style token and API key values while preserving their keys', () => {
  const redacted = redactSecrets('{"token":"token-value","apiKey":"key-value","access_token":"access-value","secret":"secret-value"}');
  assert.equal(redacted, '{"token":"[REDACTED]","apiKey":"[REDACTED]","access_token":"[REDACTED]","secret":"[REDACTED]"}');
});
