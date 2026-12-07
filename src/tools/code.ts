import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runProcess, type ExecutionOptions } from './shell.js';

export async function codeRun(language: 'node' | 'python3', code: string, options: ExecutionOptions): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'aera-code-'));
  const file = join(directory, language === 'node' ? 'main.mjs' : 'main.py');
  try {
    await writeFile(file, code, { mode: 0o600 });
    return await runProcess(language, [file], { ...options, cwd: directory });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
