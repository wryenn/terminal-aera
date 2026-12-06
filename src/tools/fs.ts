import { mkdir, readdir, readFile, stat, unlink, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, sep } from 'node:path';
import { checkpointFile } from '../core/checkpoints.js';
import { resolveWorkspacePath, type PermissionProfile } from '../core/permissions.js';
import { AERA_HOME } from '../store/paths.js';

export interface FsContext {
  cwd: string;
  profile: PermissionProfile;
  runId: string;
  onChanged?: (path: string) => Promise<void> | void;
}

function isAeraStorePath(path: string): boolean {
  const rel = relative(AERA_HOME, path);
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel));
}

export async function fsList(args: Record<string, unknown>, context: FsContext): Promise<string> {
  const target = await resolveWorkspacePath(String(args.path ?? '.'), context.cwd, context.profile);
  const entries = await readdir(target, { withFileTypes: true });
  return entries.map(entry => `${entry.isDirectory() ? 'd' : 'f'} ${entry.name}`).join('\n');
}

export async function fsRead(args: Record<string, unknown>, context: FsContext): Promise<string> {
  const target = await resolveWorkspacePath(String(args.path ?? ''), context.cwd, context.profile);
  const limit = Math.min(Math.max(Number(args.maxBytes ?? 100_000), 1), 500_000);
  return (await readFile(target)).subarray(0, limit).toString('utf8');
}

export async function fsWrite(args: Record<string, unknown>, context: FsContext): Promise<string> {
  const target = await resolveWorkspacePath(String(args.path ?? ''), context.cwd, context.profile, true);
  await checkpointFile(context.runId, target);
  const privateStore = isAeraStorePath(target);
  await mkdir(dirname(target), { recursive: true, ...(privateStore ? { mode: 0o700 } : {}) });
  await writeFile(target, String(args.content ?? ''), privateStore ? { mode: 0o600 } : {});
  await context.onChanged?.(target);
  return `Yazıldı: ${target}`;
}

export async function fsEdit(args: Record<string, unknown>, context: FsContext): Promise<string> {
  const target = await resolveWorkspacePath(String(args.path ?? ''), context.cwd, context.profile, true);
  const search = String(args.search ?? '');
  const replace = String(args.replace ?? '');
  if (!search) throw new Error('search boş olamaz');
  const original = await readFile(target, 'utf8');
  const first = original.indexOf(search);
  if (first < 0) throw new Error('Tam eşleşme bulunamadı');
  if (original.indexOf(search, first + search.length) >= 0) throw new Error('Birden fazla eşleşme var; daha belirgin bir arama metni verin');
  await checkpointFile(context.runId, target);
  await writeFile(target, original.slice(0, first) + replace + original.slice(first + search.length), { mode: (await stat(target)).mode & 0o777 });
  await context.onChanged?.(target);
  return `Düzenlendi: ${target}`;
}

export async function fsDelete(args: Record<string, unknown>, context: FsContext): Promise<string> {
  const target = await resolveWorkspacePath(String(args.path ?? ''), context.cwd, context.profile, true);
  await checkpointFile(context.runId, target);
  await unlink(target);
  await context.onChanged?.(target);
  return `Silindi: ${target}`;
}
