import assert from 'node:assert/strict';
import { test } from 'node:test';
import { banner, CLI_VERSION } from '../src/cli/banner.js';

test('banner(false) is plain when output is non-interactive', () => {
  assert.equal(banner(false).includes('\u001b['), false);
});

test('banner uses a compact title below 40 columns', () => {
  const descriptor = Object.getOwnPropertyDescriptor(process.stdout, 'columns');
  try {
    Object.defineProperty(process.stdout, 'columns', { configurable: true, value: 39 });
    const output = banner(false);
    assert.equal(output.split('\n').length, 1);
    assert.match(output, /^AERA\b/);
  } finally {
    if (descriptor) Object.defineProperty(process.stdout, 'columns', descriptor);
    else Reflect.deleteProperty(process.stdout, 'columns');
  }
});

test('banner includes the CLI version', () => {
  assert.ok(banner(false).includes(`v${CLI_VERSION}`));
});
