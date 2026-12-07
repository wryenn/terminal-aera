import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { Agent, fetch as undiciFetch, type Response as UndiciResponse } from 'undici';
import { runProcess } from './shell.js';

function isPrivateIPv4(value: string): boolean {
  const parts = value.split('.').map(Number);
  if (parts.length !== 4 || parts.some(part => !Number.isInteger(part) || part < 0 || part > 255)) return true;
  const [a, b] = parts as [number, number, number, number];
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254)
    || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
    || (a === 100 && b >= 64 && b <= 127) || (a === 192 && b === 0 && (parts[2] === 0 || parts[2] === 2))
    || (a === 192 && b === 88 && parts[2] === 99)
    || (a === 198 && (b === 18 || b === 19))
    || (a === 198 && b === 51 && parts[2] === 100)
    || (a === 203 && b === 0 && parts[2] === 113) || a >= 224;
}

function isPrivateIPv6(value: string): boolean {
  let address = value.toLowerCase().split('%')[0]!;
  const embeddedIPv4 = address.match(/(\d{1,3}(?:\.\d{1,3}){3})$/)?.[1];
  if (embeddedIPv4) {
    const bytes = embeddedIPv4.split('.').map(Number);
    if (bytes.some(part => part < 0 || part > 255)) return true;
    address = `${address.slice(0, -embeddedIPv4.length)}${((bytes[0]! << 8) | bytes[1]!).toString(16)}:${((bytes[2]! << 8) | bytes[3]!).toString(16)}`;
  }
  const halves = address.split('::');
  if (halves.length > 2) return true;
  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves[1] ? halves[1].split(':') : [];
  const missing = 8 - left.length - right.length;
  if ((halves.length === 1 && missing !== 0) || missing < 0) return true;
  const parts = [...left, ...Array(missing).fill('0'), ...right].map(part => Number.parseInt(part || '0', 16));
  if (parts.length !== 8 || parts.some(part => !Number.isInteger(part) || part < 0 || part > 0xffff)) return true;
  const mapped = parts.slice(0, 5).every(part => part === 0) && parts[5] === 0xffff;
  if (mapped) {
    const ipv4 = `${parts[6]! >> 8}.${parts[6]! & 255}.${parts[7]! >> 8}.${parts[7]! & 255}`;
    return isPrivateIPv4(ipv4);
  }
  const first = parts[0]!;
  const globalUnicast = (first & 0xe000) === 0x2000;
  const documentation = first === 0x2001 && parts[1] === 0x0db8;
  const teredo = first === 0x2001 && parts[1] === 0;
  const sixToFour = first === 0x2002;
  return !globalUnicast || documentation || teredo || sixToFour;
}

export function isPublicAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) return !isPrivateIPv4(address);
  if (version === 6) return !isPrivateIPv6(address);
  return false;
}

const webDispatcher = new Agent({
  connect: {
    lookup(hostname, options, callback) {
      void lookup(hostname, { all: true, verbatim: true }).then(addresses => {
        if (!addresses.length || addresses.some(item => !isPublicAddress(item.address))) {
          callback(new Error('Özel ağ adreslerine erişim engellendi'), '', 0);
          return;
        }
        const family = options.family === 'IPv4' ? 4 : options.family === 'IPv6' ? 6 : options.family;
        const candidates = family ? addresses.filter(item => item.family === family) : addresses;
        if (!candidates.length) {
          callback(Object.assign(new Error('DNS adresi bulunamadı'), { code: 'ENOTFOUND' }), '', 0);
        } else if (options.all) {
          callback(null, candidates);
        } else {
          const selected = candidates[0]!;
          callback(null, selected.address, selected.family);
        }
      }).catch(error => {
        callback(error instanceof Error ? error : new Error(String(error)), '', 0);
      });
    },
  },
});

export async function assertPublicUrl(input: string): Promise<URL> {
  const url = new URL(input);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Yalnızca http ve https bağlantılarına izin verilir');
  if (url.username || url.password) throw new Error('URL içinde kullanıcı adı/parola kabul edilmez');
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host === 'metadata.google.internal') {
    throw new Error('Özel ağ adreslerine erişim engellendi');
  }
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true, verbatim: true });
  if (!addresses.length || addresses.some(item => !isPublicAddress(item.address))) throw new Error('Özel ağ adreslerine erişim engellendi');
  return url;
}

async function boundedBody(response: UndiciResponse, maxBytes: number): Promise<string> {
  const declared = Number(response.headers.get('content-length') ?? 0);
  if (declared > maxBytes) throw new Error('Yanıt boyut sınırını aştı');
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new Error('Yanıt boyut sınırını aştı');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

export async function webFetch(input: string, maxBytes = 1_000_000, signal?: AbortSignal): Promise<string> {
  let url = await assertPublicUrl(input);
  let response: UndiciResponse | undefined;
  for (let redirect = 0; redirect <= 5; redirect++) {
    const timeout = AbortSignal.timeout(15_000);
    const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
    response = await undiciFetch(url, {
      dispatcher: webDispatcher,
      redirect: 'manual',
      signal: requestSignal,
      headers: { 'user-agent': 'aera-cli/0.1' },
    });
    if (![301, 302, 303, 307, 308].includes(response.status)) break;
    const location = response.headers.get('location');
    if (!location || redirect === 5) throw new Error('Çok fazla yönlendirme');
    url = await assertPublicUrl(new URL(location, url).toString());
  }
  if (!response?.ok) throw new Error(`Web isteği başarısız (${response?.status ?? 0})`);
  return (await boundedBody(response, maxBytes)).slice(0, maxBytes);
}

export async function webSearch(query: string, maxResults = 5, signal?: AbortSignal): Promise<Array<{ title: string; url: string; snippet: string }>> {
  const html = await webFetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, 1_000_000, signal);
  const results: Array<{ title: string; url: string; snippet: string }> = [];
  const blocks = html.match(/<div class="result[^"]*"[\s\S]*?<\/div>\s*<\/div>/g) ?? [];
  for (const block of blocks) {
    const link = block.match(/<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
    if (!link) continue;
    const href = link[1]!.replaceAll('&amp;', '&');
    const url = new URL(href, 'https://duckduckgo.com/');
    const target = url.searchParams.get('uddg') ?? href;
    results.push({
      title: link[2]!.replace(/<[^>]+>/g, '').replaceAll('&amp;', '&').trim(),
      url: target,
      snippet: (block.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/a>/)?.[1] ?? '').replace(/<[^>]+>/g, '').trim(),
    });
    if (results.length >= Math.max(1, Math.min(10, maxResults))) break;
  }
  return results;
}

export async function termuxCommand(binary: string, args: string[], cwd = process.cwd()): Promise<string> {
  return runProcess(binary, args, { cwd, timeoutMs: 60_000, outputLimit: 20_000 });
}
