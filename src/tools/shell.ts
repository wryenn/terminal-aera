import { spawn } from 'node:child_process';
import { detectEnvironment } from '../core/env.js';

export interface ExecutionOptions {
  cwd: string;
  timeoutMs?: number;
  outputLimit?: number;
  signal?: AbortSignal;
}

export async function shellExec(command: string, options: ExecutionOptions): Promise<string> {
  const env = await detectEnvironment();
  const executable = process.platform === 'win32' ? 'powershell.exe' : env.binaries.includes('bash') ? 'bash' : 'sh';
  const args = process.platform === 'win32' ? ['-NoProfile', '-NonInteractive', '-Command', command] : executable === 'bash' ? ['-lc', command] : ['-c', command];
  return runProcess(executable, args, options);
}

export function runProcess(executable: string, args: string[], options: ExecutionOptions): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, { cwd: options.cwd, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    const limit = options.outputLimit ?? 20_000;
    let output = '';
    let timedOut = false;
    const collect = (data: Buffer) => {
      if (output.length < limit) output += data.toString('utf8').slice(0, limit - output.length);
    };
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGTERM');
      setTimeout(() => child.kill('SIGKILL'), 1000).unref();
    }, options.timeoutMs ?? 30_000);
    const abort = () => child.kill('SIGTERM');
    options.signal?.addEventListener('abort', abort, { once: true });
    child.on('error', error => {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', abort);
      reject(error);
    });
    child.on('close', code => {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', abort);
      if (timedOut) reject(new Error(`Komut zaman aşımına uğradı (${options.timeoutMs ?? 30_000} ms)`));
      else if (options.signal?.aborted) reject(new Error('İşlem iptal edildi'));
      else resolve(`${output}${output.length >= limit ? '\n[çıktı sınırı]' : ''}\n[çıkış kodu: ${code ?? 'sinyal'}]`);
    });
  });
}
