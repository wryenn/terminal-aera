import { openSync, closeSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { CoreClient } from '../../protocol/client.js';
import { readConfig } from '../../store/config.js';
import { storePaths } from '../../store/paths.js';
import { writeJson } from '../../store/files.js';
import { ensureCoreCredentials, getLanAddresses } from '../../daemon/server.js';
import { gray, green, yellow } from '../render.js';

type Flags = Record<string, string | boolean | string[] | undefined>;

export async function persistCorePort(port: number): Promise<void> {
  const credentials = await ensureCoreCredentials();
  await writeJson(storePaths.core, { ...credentials, port });
}

async function readPid(): Promise<number | undefined> {
  try {
    const pid = Number(await readFile(storePaths.corePid, 'utf8'));
    if (Number.isInteger(pid) && pid > 0) return pid;
  } catch {}
  return undefined;
}

async function isRunning(pid: number): Promise<boolean> {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function waitReady(baseUrl: string, token: string): Promise<boolean> {
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      await new CoreClient(baseUrl, token).status();
      return true;
    } catch {
      await new Promise(resolve => setTimeout(resolve, 150));
    }
  }
  return false;
}

export async function coreCommand(args: string[], flags: Flags): Promise<void> {
  const [action] = args;
  const config = await readConfig();
  const credentials = await ensureCoreCredentials();
  const port = Number(flags.port ?? credentials.port ?? 7788);
  const host = flags.lan ? '0.0.0.0' : '127.0.0.1';
  const baseUrl = config.core?.url ?? `http://127.0.0.1:${port}`;
  const token = config.core?.token ?? credentials.token;

  if (action === 'serve') {
    const { createCoreServer } = await import('../../daemon/server.js');
    const server = await createCoreServer({ host, port });
    await persistCorePort(server.port);
    await writeFile(storePaths.corePid, `${process.pid}\n`, { mode: 0o600 });
    process.stdout.write(`Core çalışıyor: http://${host}:${server.port}\n`);
    await new Promise<void>(resolve => {
      process.once('SIGINT', resolve);
      process.once('SIGTERM', resolve);
    });
    await server.close();
    await rm(storePaths.corePid, { force: true });
    return;
  }
  if (action === 'start') {
    const pid = await readPid();
    if (pid && await isRunning(pid)) {
      process.stdout.write(`Core zaten çalışıyor (PID ${pid}).\n`);
      return;
    }
    await persistCorePort(port);
    const entry = process.argv[1];
    if (!entry) throw new Error('CLI giriş dosyası bulunamadı');
    const fd = openSync(storePaths.coreLog, 'a');
    const child = spawn(process.execPath, [...process.execArgv, entry, 'core', 'serve', ...(flags.lan ? ['--lan'] : []), '--port', String(port)], {
      detached: true, windowsHide: true, stdio: ['ignore', fd, fd],
    });
    child.unref();
    closeSync(fd);
    if (!child.pid) throw new Error('Core işlemi başlatılamadı');
    await writeFile(storePaths.corePid, `${child.pid}\n`, { mode: 0o600 });
    const url = flags.lan ? `http://127.0.0.1:${port}` : `http://127.0.0.1:${port}`;
    if (!await waitReady(url, credentials.token)) {
      process.stdout.write(yellow('Core başlatıldı ancak henüz yanıt vermiyor; `aera core logs` ile kontrol edin.\n'));
      return;
    }
    process.stdout.write(green(`Core başlatıldı (PID ${child.pid})\n`));
    return;
  }
  if (action === 'stop') {
    const pid = await readPid();
    if (!pid || !await isRunning(pid)) {
      await rm(storePaths.corePid, { force: true });
      process.stdout.write('Core çalışmıyor.\n');
      return;
    }
    process.kill(pid, 'SIGTERM');
    await rm(storePaths.corePid, { force: true });
    process.stdout.write('Core durduruldu.\n');
    return;
  }
  if (action === 'status') {
    const pid = await readPid();
    try {
      const status = await new CoreClient(baseUrl, token).status();
      process.stdout.write(`${JSON.stringify({ ...status, pid }, null, 2)}\n`);
    } catch {
      process.stdout.write('Core çalışmıyor.\n');
    }
    return;
  }
  if (action === 'logs') {
    try {
      process.stdout.write(await readFile(storePaths.coreLog, 'utf8'));
    } catch {
      process.stdout.write(gray('Core log dosyası bulunamadı.\n'));
    }
    return;
  }
  if (!action) {
    process.stdout.write('Kullanım: aera core start|stop|status|logs|serve [--lan]\n');
    return;
  }
  throw new Error(`Bilinmeyen Core komutu: ${action}`);
}
