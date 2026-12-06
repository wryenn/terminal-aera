import { updateConfig } from '../../store/config.js';
import { listDevices, pairDevice, revokeDevice } from '../../core/devices.js';
import { getLanAddresses } from '../../daemon/server.js';
import { CoreClient } from '../../protocol/client.js';

type Flags = Record<string, string | boolean | string[] | undefined>;

export async function deviceCommand(args: string[], flags: Flags): Promise<void> {
  const [action, ...rest] = args;
  if (action === 'pair') {
    const name = String(flags.name ?? rest.join(' ') ?? 'Termux').trim() || 'Termux';
    const paired = await pairDevice(name);
    const port = Number(flags.port ?? 7788);
    process.stdout.write(`Eşleştirme kodu: ${paired.code}\n`);
    process.stdout.write(`aera device connect <host:${port}> --token ${paired.token} --name ${name}\n`);
    const addresses = getLanAddresses();
    if (addresses.length) process.stdout.write(`LAN adresleri: ${addresses.map(address => `${address}:${port}`).join(', ')}\n`);
    else process.stdout.write('LAN IP bulunamadı. Tailscale IP veya SSH tüneli kullanabilirsiniz.\n');
    return;
  }
  if (action === 'list') {
    const devices = await listDevices();
    if (!devices.length) process.stdout.write('Eşlenmiş cihaz yok.\n');
    for (const device of devices) process.stdout.write(`${device.name}  ${device.createdAt}\n`);
    return;
  }
  if (action === 'revoke') {
    const name = rest.join(' ');
    if (!name) throw new Error('Cihaz adı gerekli');
    await revokeDevice(name);
    process.stdout.write(`Cihaz erişimi kaldırıldı: ${name}\n`);
    return;
  }
  if (action === 'connect') {
    const address = rest[0];
    const token = typeof flags.token === 'string' ? flags.token : '';
    if (!address || !token) throw new Error('Kullanım: aera device connect <host:port> --token T [--name]');
    const url = /^https?:\/\//.test(address) ? address : `http://${address}`;
    const response = await fetch(new URL('/health', url), { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`Core yanıt vermedi (${response.status})`);
    await new CoreClient(url, token).status();
    await updateConfig({ core: { url: url.replace(/\/$/, ''), token, name: typeof flags.name === 'string' ? flags.name : undefined } });
    process.stdout.write(`Core bağlantısı kaydedildi: ${url}\n`);
    return;
  }
  process.stdout.write('Kullanım: aera device pair|list|revoke|connect <adres>\n');
}
