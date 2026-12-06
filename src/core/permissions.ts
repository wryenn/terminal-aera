import { lstat, readlink, realpath } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import type { Capability } from '../protocol/types.js';
import { storePaths } from '../store/paths.js';

export type PermissionProfile = 'safe' | 'standard' | 'full';

export const CRITICAL_TOOLS = new Set(['shell_exec', 'code_run', 'fs_delete', 'git_commit', 'termux_camera_photo', 'termux_location']);
const READ_ONLY = new Set(['fs_list', 'fs_read', 'fs_path_check', 'web_fetch', 'web_search', 'browser_open', 'git_status', 'git_diff', 'termux_battery', 'termux_clipboard_get']);

export function isCritical(tool: string): boolean {
  return CRITICAL_TOOLS.has(tool) || tool.startsWith('mcp_');
}

export function canUseTool(tool: string, profile: PermissionProfile): { enabled: boolean; reason?: string } {
  if (profile === 'safe' && !READ_ONLY.has(tool)) return { enabled: false, reason: 'safe profili yalnızca salt okunur araçlara izin verir' };
  return { enabled: true };
}

function within(root: string, target: string): boolean {
  const rel = relative(root, target);
  return rel === '' || (!rel.startsWith(`..${sep}`) && rel !== '..' && !isAbsolute(rel));
}

async function canonicalCandidate(target: string): Promise<string> {
  let probe = target;
  const suffix: string[] = [];
  let symlinks = 0;
  while (true) {
    try {
      return resolve(await realpath(probe), ...suffix.reverse());
    } catch {
      try {
        const info = await lstat(probe);
        if (info.isSymbolicLink()) {
          if (++symlinks > 40) throw new Error('Çok fazla sembolik bağlantı');
          const link = await readlink(probe);
          probe = isAbsolute(link) ? link : resolve(dirname(probe), link);
          continue;
        }
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (code !== 'ENOENT' && code !== 'ENOTDIR') throw error;
      }
      const parent = dirname(probe);
      if (parent === probe) return resolve(target);
      suffix.push(probe.slice(parent.length + 1));
      probe = parent;
    }
  }
}

export async function resolveWorkspacePath(input: string, cwd: string, profile: PermissionProfile, write = false): Promise<string> {
  const target = resolve(cwd, input);
  const root = await realpath(cwd);
  const canonical = await canonicalCandidate(target);
  const protectedPaths = await Promise.all([storePaths.keys, storePaths.core, storePaths.devices, storePaths.config]
    .map(path => canonicalCandidate(resolve(path))));
  if (protectedPaths.some(path => canonical === path || within(path, canonical))) {
    throw new Error('AERA kimlik bilgilerine erişim engellendi');
  }
  if (profile !== 'full' && !within(root, canonical)) throw new Error('Çalışma klasörünün dışına erişim engellendi');
  return target;
}

export function capabilityList(profile: PermissionProfile): Capability[] {
  const names = ['fs_list', 'fs_read', 'fs_write', 'fs_edit', 'fs_delete', 'fs_path_check', 'shell_exec', 'code_run', 'web_fetch', 'web_search', 'browser_open', 'git_status', 'git_diff', 'git_commit'];
  return names.map(name => {
    const allowed = canUseTool(name, profile);
    return { name, enabled: allowed.enabled, reason: allowed.reason, critical: isCritical(name) };
  });
}
