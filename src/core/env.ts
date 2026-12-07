import { access, readFile } from 'node:fs/promises';
import { delimiter, join } from 'node:path';
import { homedir } from 'node:os';

export type OperatingSystem = 'termux' | 'windows' | 'linux' | 'kali' | 'macos' | 'unknown';

export interface EnvironmentInfo {
  os: OperatingSystem;
  termux: boolean;
  hasDisplay: boolean;
  binaries: string[];
  home: string;
  nodeVersion: string;
}

const CANDIDATE_BINARIES = ['bash', 'sh', 'git', 'node', 'python3', 'npm', 'termux-notification', 'termux-clipboard-get', 'termux-clipboard-set', 'termux-battery-status', 'termux-camera-photo', 'termux-location', 'termux-share'];

async function hasBinary(name: string): Promise<boolean> {
  if (process.platform === 'win32') return (process.env.PATH ?? '').toLowerCase().includes(name.toLowerCase());
  for (const directory of (process.env.PATH ?? '').split(delimiter)) {
    try {
      await access(join(directory, name));
      return true;
    } catch {}
  }
  return false;
}

export async function detectEnvironment(): Promise<EnvironmentInfo> {
  const termux = Boolean(process.env.TERMUX_VERSION || process.env.PREFIX?.includes('com.termux'));
  let os: OperatingSystem = termux ? 'termux' : process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'macos' : process.platform === 'linux' ? 'linux' : 'unknown';
  if (!termux && os === 'linux') {
    try {
      const release = await readFile('/etc/os-release', 'utf8');
      const id = release.match(/^ID=(.*)$/m)?.[1]?.replaceAll('"', '');
      if (id === 'kali') os = 'kali';
    } catch {}
  }
  const binaries = (await Promise.all(CANDIDATE_BINARIES.map(async name => await hasBinary(name) ? name : null))).filter((value): value is string => Boolean(value));
  return { os, termux, hasDisplay: Boolean(process.env.DISPLAY || process.env.WAYLAND_DISPLAY), binaries, home: homedir(), nodeVersion: process.version };
}
