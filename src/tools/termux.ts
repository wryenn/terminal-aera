import { access } from 'node:fs/promises';
import { checkpointFile } from '../core/checkpoints.js';
import { resolveWorkspacePath, type PermissionProfile } from '../core/permissions.js';
import { termuxCommand } from './web.js';

export interface TermuxContext {
  enabled: boolean;
  binaries: string[];
  cwd: string;
  profile: PermissionProfile;
  runId: string;
  onChanged?: (path: string) => Promise<void> | void;
}

function requireTermux(context: TermuxContext, binary: string): void {
  if (!context.enabled || !context.binaries.includes(binary)) throw new Error(`${binary} bu Termux ortamında kullanılamıyor`);
}

export async function termuxNotify(args: Record<string, unknown>, context: TermuxContext): Promise<string> {
  requireTermux(context, 'termux-notification');
  return termuxCommand('termux-notification', ['--title', String(args.title ?? 'AERA'), '--content', String(args.message ?? '')], context.cwd);
}

export async function termuxClipboardGet(context: TermuxContext): Promise<string> {
  requireTermux(context, 'termux-clipboard-get');
  return termuxCommand('termux-clipboard-get', [], context.cwd);
}

export async function termuxClipboardSet(args: Record<string, unknown>, context: TermuxContext): Promise<string> {
  requireTermux(context, 'termux-clipboard-set');
  return termuxCommand('termux-clipboard-set', [String(args.text ?? '')], context.cwd);
}

export async function termuxBattery(context: TermuxContext): Promise<string> {
  requireTermux(context, 'termux-battery-status');
  return termuxCommand('termux-battery-status', [], context.cwd);
}

export async function termuxCameraPhoto(args: Record<string, unknown>, context: TermuxContext): Promise<string> {
  requireTermux(context, 'termux-camera-photo');
  const target = await resolveWorkspacePath(String(args.path ?? 'photo.jpg'), context.cwd, context.profile, true);
  await checkpointFile(context.runId, target);
  await termuxCommand('termux-camera-photo', ['-c', String(args.camera ?? 0), target], context.cwd);
  await context.onChanged?.(target);
  return `Fotoğraf kaydedildi: ${target}`;
}

export async function termuxLocation(context: TermuxContext): Promise<string> {
  requireTermux(context, 'termux-location');
  return termuxCommand('termux-location', ['-p', 'network'], context.cwd);
}

export async function termuxShare(args: Record<string, unknown>, context: TermuxContext): Promise<string> {
  requireTermux(context, 'termux-share');
  const target = await resolveWorkspacePath(String(args.path ?? ''), context.cwd, context.profile);
  await access(target);
  return termuxCommand('termux-share', [target], context.cwd);
}
