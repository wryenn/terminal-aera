import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertPublicUrl, isPublicAddress } from '../src/tools/web.js';

test('address screening rejects private and special-use networks', () => {
  for (const address of ['127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.1.2', '169.254.169.254', '100.64.0.1', '::1', 'fc00::1', 'fe80::1', '::ffff:127.0.0.1', '2001:db8::1']) {
    assert.equal(isPublicAddress(address), false, address);
  }
  assert.equal(isPublicAddress('8.8.8.8'), true);
  assert.equal(isPublicAddress('2001:4860:4860::8888'), true);
});

test('URL guard blocks local hosts and non-HTTP protocols', async () => {
  await assert.rejects(assertPublicUrl('http://127.0.0.1/'), /Özel ağ/);
  await assert.rejects(assertPublicUrl('http://localhost/'), /Özel ağ/);
  await assert.rejects(assertPublicUrl('http://service.local/'), /Özel ağ/);
  await assert.rejects(assertPublicUrl('file:///etc/passwd'), /Yalnızca http/);
  await assert.rejects(assertPublicUrl('http://user:pass@example.com/'), /kullanıcı adı/);
});
