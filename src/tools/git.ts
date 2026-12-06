import { runProcess } from './shell.js';
import type { ExecutionOptions } from './shell.js';

export function gitStatus(options: ExecutionOptions): Promise<string> {
  return runProcess('git', ['status', '--short', '--branch'], options);
}

export function gitDiff(options: ExecutionOptions): Promise<string> {
  return runProcess('git', ['diff', '--'], options);
}

export function gitCommit(message: string, options: ExecutionOptions): Promise<string> {
  return runProcess('git', ['commit', '-m', message], options);
}
