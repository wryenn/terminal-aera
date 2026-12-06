import { lstat, mkdir, readFile, readlink, readdir, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { runDir } from '../store/runs.js';

interface Snapshot {
  path: string;
  existed: boolean;
  content?: string;
  mode?: number;
  symlink?: string;
}

function snapshotDir(runId: string): string {
  return join(runDir(runId), 'snapshots');
}

export async function checkpointFile(runId: string, path: string): Promise<void> {
  const dir = snapshotDir(runId);
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const id = createHash('sha256').update(path).digest('hex');
  const snapshotPath = join(dir, `${id}.json`);
  try {
    await stat(snapshotPath);
    return;
  } catch {}
  let snapshot: Snapshot;
  try {
    const info = await lstat(path);
    snapshot = info.isSymbolicLink()
      ? { path, existed: true, symlink: await readlink(path) }
      : { path, existed: true, content: (await readFile(path)).toString('base64'), mode: info.mode & 0o777 };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    snapshot = { path, existed: false };
  }
  await writeFile(snapshotPath, `${JSON.stringify(snapshot)}\n`, { mode: 0o600 });
  const orderPath = join(dir, 'order.json');
  let order: string[] = [];
  try {
    order = JSON.parse(await readFile(orderPath, 'utf8')) as string[];
  } catch {}
  if (!order.includes(id)) {
    order.push(id);
    await writeFile(orderPath, `${JSON.stringify(order)}\n`, { mode: 0o600 });
  }
}

export async function rollbackRun(runId: string): Promise<string[]> {
  const dir = snapshotDir(runId);
  let ids: string[];
  try {
    ids = JSON.parse(await readFile(join(dir, 'order.json'), 'utf8')) as string[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    ids = (await readdir(dir)).filter(name => /^[a-f0-9]{64}\.json$/.test(name)).map(name => name.slice(0, -5)).sort();
  }
  const restored: string[] = [];
  for (const id of ids.reverse()) {
    const snapshot = JSON.parse(await readFile(join(dir, `${id}.json`), 'utf8')) as Snapshot;
    if (!snapshot.existed) {
      await rm(snapshot.path, { force: true, recursive: false });
    } else {
      await mkdir(dirname(snapshot.path), { recursive: true, mode: 0o700 });
      if (snapshot.symlink !== undefined) {
        await rm(snapshot.path, { force: true, recursive: false });
        await symlink(snapshot.symlink, snapshot.path);
      } else {
        await writeFile(snapshot.path, Buffer.from(snapshot.content ?? '', 'base64'), { mode: snapshot.mode ?? 0o600 });
      }
    }
    restored.push(snapshot.path);
  }
  return restored;
}
