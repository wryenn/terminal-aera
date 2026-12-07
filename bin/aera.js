#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const entry = fileURLToPath(import.meta.resolve('aera-core/dist/cli/index.js'));
const result = spawnSync(process.execPath, [entry, ...process.argv.slice(2)], { stdio: 'inherit' });
if (result.error) {
  process.stderr.write(`Hata: ${result.error.message}\n`);
  process.exit(1);
}
process.exit(result.status ?? (result.signal === 'SIGINT' ? 130 : 1));
