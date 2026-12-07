#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { constants } from 'node:os';

const entry = createRequire(import.meta.url).resolve('aera-core/dist/cli/index.js');
const child = spawn(process.execPath, [entry, ...process.argv.slice(2)], { stdio: 'inherit' });

// Ctrl+C already reaches the child through the terminal's process group.
process.on('SIGINT', () => {});
// A process-group stop already signals the child, so forward once and only if it is still running.
let forwarded = false;
for (const signal of ['SIGTERM', 'SIGHUP']) {
  process.on(signal, () => {
    if (forwarded) return;
    forwarded = true;
    setTimeout(() => {
      if (child.exitCode === null && child.signalCode === null) child.kill(signal);
    }, 1000).unref();
  });
}

child.on('error', error => {
  process.stderr.write(`Hata: ${error.message}\n`);
  process.exit(1);
});
child.on('exit', (code, signal) => {
  process.exit(signal ? 128 + (constants.signals[signal] ?? 0) : (code ?? 1));
});
