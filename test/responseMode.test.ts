import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyResponseMode, ULTRA_DIRECTIVE } from '../src/core/responseMode.js';
import type { ChatMessage } from '../src/protocol/types.js';

test('response mode normal leaves messages unchanged', () => {
  const messages: ChatMessage[] = [{ role: 'user', content: 'hello' }];
  assert.equal(applyResponseMode(messages, 'normal'), messages);
});

test('Ultra response mode appends the directive to the first system message', () => {
  const messages: ChatMessage[] = [
    { role: 'system', content: 'Be concise.' },
    { role: 'user', content: 'hello' },
  ];
  assert.deepEqual(applyResponseMode(messages, 'ultra'), [
    { role: 'system', content: `Be concise.\n\n${ULTRA_DIRECTIVE}` },
    { role: 'user', content: 'hello' },
  ]);
});

test('Ultra response mode inserts a system message when none exists', () => {
  const messages: ChatMessage[] = [{ role: 'user', content: 'hello' }];
  assert.deepEqual(applyResponseMode(messages, 'ultra'), [
    { role: 'system', content: ULTRA_DIRECTIVE },
    { role: 'user', content: 'hello' },
  ]);
});
