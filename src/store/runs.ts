import { appendFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { Run, RunEvent } from '../protocol/types.js';
import { storePaths } from './paths.js';
import { redactSecrets } from '../core/redact.js';

export function runDir(id: string): string {
  return join(storePaths.runs, id);
}

export async function createRun(input: Pick<Run, 'goal' | 'profile' | 'cwd'> & Partial<Pick<Run, 'model' | 'responseMode'>>): Promise<Run> {
  const now = new Date().toISOString();
  const run: Run = { ...input, id: randomUUID(), status: 'queued', createdAt: now, updatedAt: now };
  await mkdir(runDir(run.id), { recursive: true, mode: 0o700 });
  await writeRun(run);
  return run;
}

export async function writeRun(run: Run): Promise<void> {
  await mkdir(runDir(run.id), { recursive: true, mode: 0o700 });
  run.updatedAt = new Date().toISOString();
  run.goal = redactSecrets(run.goal);
  if (run.result) run.result = redactSecrets(run.result);
  if (run.error) run.error = redactSecrets(run.error);
  await writeFile(join(runDir(run.id), 'run.json'), `${JSON.stringify(run, null, 2)}\n`, { mode: 0o600 });
}

export async function appendRunEvent(event: RunEvent): Promise<void> {
  await mkdir(runDir(event.runId), { recursive: true, mode: 0o700 });
  await appendFile(join(runDir(event.runId), 'events.jsonl'), `${redactSecrets(JSON.stringify(event))}\n`, { mode: 0o600 });
}

export async function getRun(id: string): Promise<Run | undefined> {
  try {
    return JSON.parse(await readFile(join(runDir(id), 'run.json'), 'utf8')) as Run;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    return undefined;
  }
}

export async function getRunEvents(id: string): Promise<RunEvent[]> {
  try {
    return (await readFile(join(runDir(id), 'events.jsonl'), 'utf8')).split('\n').filter(Boolean).map(line => JSON.parse(line) as RunEvent);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    return [];
  }
}

export async function listRuns(): Promise<Run[]> {
  await mkdir(storePaths.runs, { recursive: true, mode: 0o700 });
  const runs = await Promise.all((await readdir(storePaths.runs)).map(getRun));
  return runs.filter((run): run is Run => Boolean(run)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
