import type { Capability } from '../protocol/types.js';
import type { EnvironmentInfo } from '../core/env.js';
import { isCritical, canUseTool, capabilityList, resolveWorkspacePath, type PermissionProfile } from '../core/permissions.js';
import { checkpointFile } from '../core/checkpoints.js';
import type { AeraConfig } from '../store/config.js';
import { fsDelete, fsEdit, fsList, fsRead, fsWrite } from './fs.js';
import { codeRun } from './code.js';
import { gitCommit, gitDiff, gitStatus } from './git.js';
import { browserOpen } from './browser.js';
import { webFetch, webSearch } from './web.js';
import {
  termuxBattery, termuxCameraPhoto, termuxClipboardGet, termuxClipboardSet,
  termuxLocation, termuxNotify, termuxShare,
} from './termux.js';
import { mcpServers, StdioMcpClient } from './mcp.js';

export interface ToolContext {
  cwd: string;
  profile: PermissionProfile;
  runId: string;
  signal?: AbortSignal;
  env: EnvironmentInfo;
  config: AeraConfig;
  onChanged?: (path: string) => Promise<void> | void;
}

export interface ToolDefinition extends Capability {
  description: string;
  schema: Record<string, unknown>;
  execute(args: Record<string, unknown>, context: ToolContext): Promise<string>;
}

const objectSchema = (properties: Record<string, unknown>, required: string[] = []): Record<string, unknown> => ({
  type: 'object', properties, required, additionalProperties: false,
});

const stringField = { type: 'string' };

export async function toolDefinitions(env: EnvironmentInfo, profile: PermissionProfile, config: AeraConfig): Promise<ToolDefinition[]> {
  const termuxContext = (context: ToolContext) => ({
    enabled: env.termux, binaries: env.binaries, cwd: context.cwd, profile: context.profile,
    runId: context.runId, onChanged: context.onChanged,
  });
  const definitions: ToolDefinition[] = [
    { name: 'fs_list', description: 'Dosya ve dizinleri listeler', schema: objectSchema({ path: stringField }), critical: false, enabled: true, execute: (args, context) => fsList(args, context) },
    { name: 'fs_read', description: 'Bir dosyanın metnini okur', schema: objectSchema({ path: stringField }, ['path']), critical: false, enabled: true, execute: (args, context) => fsRead(args, context) },
    { name: 'fs_write', description: 'Çalışma alanında bir dosya yazar', schema: objectSchema({ path: stringField, content: stringField }, ['path', 'content']), critical: false, enabled: true, execute: (args, context) => fsWrite(args, context) },
    { name: 'fs_edit', description: 'Dosyada tek bir tam eşleşmeyi değiştirir', schema: objectSchema({ path: stringField, search: stringField, replace: stringField }, ['path', 'search', 'replace']), critical: false, enabled: true, execute: (args, context) => fsEdit(args, context) },
    { name: 'fs_delete', description: 'Bir dosyayı siler', schema: objectSchema({ path: stringField }, ['path']), critical: isCritical('fs_delete'), enabled: true, execute: (args, context) => fsDelete(args, context) },
    { name: 'shell_exec', description: 'Bir shell komutunu çalıştırır', schema: objectSchema({ command: stringField }, ['command']), critical: true, enabled: true, execute: async (args, context) => {
      const { shellExec } = await import('./shell.js');
      return shellExec(String(args.command ?? ''), { cwd: context.cwd, signal: context.signal });
    } },
    { name: 'code_run', description: 'Node.js veya Python kodunu geçici dosyada çalıştırır', schema: objectSchema({ language: { type: 'string', enum: ['node', 'python3'] }, code: stringField }, ['language', 'code']), critical: true, enabled: true, execute: (args, context) => codeRun(args.language === 'python3' ? 'python3' : 'node', String(args.code ?? ''), { cwd: context.cwd, signal: context.signal }) },
    { name: 'web_fetch', description: 'Güvenli bir herkese açık HTTP(S) adresini getirir', schema: objectSchema({ url: stringField }, ['url']), critical: false, enabled: true, execute: async (args, context) => webFetch(String(args.url ?? ''), 1_000_000, context.signal) },
    { name: 'web_search', description: 'DuckDuckGo üzerinden web araması yapar', schema: objectSchema({ query: stringField, maxResults: { type: 'integer' } }, ['query']), critical: false, enabled: true, execute: async (args, context) => JSON.stringify(await webSearch(String(args.query ?? ''), Number(args.maxResults ?? 5), context.signal)) },
    { name: 'git_status', description: 'Git çalışma ağacı durumunu gösterir', schema: objectSchema({}), critical: false, enabled: true, execute: (_args, context) => gitStatus({ cwd: context.cwd }) },
    { name: 'git_diff', description: 'Çalışma ağacındaki değişiklikleri gösterir', schema: objectSchema({}), critical: false, enabled: true, execute: (_args, context) => gitDiff({ cwd: context.cwd }) },
    { name: 'git_commit', description: 'Değişiklikleri bir git commit ile kaydeder', schema: objectSchema({ message: stringField }, ['message']), critical: true, enabled: true, execute: (args, context) => gitCommit(String(args.message ?? ''), { cwd: context.cwd }) },
    { name: 'browser_open', description: 'Playwright varsa herkese açık bir sayfanın başlık ve metnini okur', schema: objectSchema({ url: stringField }, ['url']), critical: false, enabled: true, reason: 'Playwright isteğe bağlıdır', execute: async args => JSON.stringify(await browserOpen(String(args.url ?? ''))) },
    { name: 'termux_notify', description: 'Android bildirim alanına mesaj gönderir', schema: objectSchema({ title: stringField, message: stringField }, ['message']), critical: false, enabled: false, reason: 'Termux API gerekli', execute: (args, context) => termuxNotify(args, termuxContext(context)) },
    { name: 'termux_clipboard_get', description: 'Pano metnini okur', schema: objectSchema({}), critical: false, enabled: false, reason: 'Termux API gerekli', execute: (_args, context) => termuxClipboardGet(termuxContext(context)) },
    { name: 'termux_clipboard_set', description: 'Pano metnini ayarlar', schema: objectSchema({ text: stringField }, ['text']), critical: false, enabled: false, reason: 'Termux API gerekli', execute: (args, context) => termuxClipboardSet(args, termuxContext(context)) },
    { name: 'termux_battery', description: 'Pil durumunu gösterir', schema: objectSchema({}), critical: false, enabled: false, reason: 'Termux API gerekli', execute: (_args, context) => termuxBattery(termuxContext(context)) },
    { name: 'termux_camera_photo', description: 'Kamerayla fotoğraf çeker', schema: objectSchema({ path: stringField, camera: { type: 'integer' } }), critical: true, enabled: false, reason: 'Termux API gerekli', execute: (args, context) => termuxCameraPhoto(args, termuxContext(context)) },
    { name: 'termux_location', description: 'Cihaz konumunu alır', schema: objectSchema({}), critical: true, enabled: false, reason: 'Termux API gerekli', execute: (_args, context) => termuxLocation(termuxContext(context)) },
    { name: 'termux_share', description: 'Çalışma alanındaki bir dosyayı paylaşım menüsünde açar', schema: objectSchema({ path: stringField }, ['path']), critical: false, enabled: false, reason: 'Termux API gerekli', execute: (args, context) => termuxShare(args, termuxContext(context)) },
    { name: 'fs_path_check', description: 'Bir yolun izin profilinde güvenli olup olmadığını kontrol eder', schema: objectSchema({ path: stringField }, ['path']), critical: false, enabled: true, execute: async (args, context) => resolveWorkspacePath(String(args.path), context.cwd, context.profile) },
  ];

  for (const entry of definitions) {
    if (entry.name.startsWith('termux_')) {
      const binary = {
        termux_notify: 'termux-notification',
        termux_clipboard_get: 'termux-clipboard-get',
        termux_clipboard_set: 'termux-clipboard-set',
        termux_battery: 'termux-battery-status',
        termux_camera_photo: 'termux-camera-photo',
        termux_location: 'termux-location',
        termux_share: 'termux-share',
      }[entry.name];
      if (!env.termux || !binary || !env.binaries.includes(binary)) {
        entry.enabled = false;
        entry.reason = !env.termux ? 'yalnızca Termux ortamında kullanılabilir' : `${binary ?? 'Termux API'} PATH içinde bulunamadı`;
      } else {
        entry.enabled = true;
        entry.reason = undefined;
      }
    }
    const permission = canUseTool(entry.name, profile);
    if (!permission.enabled) {
      entry.enabled = false;
      entry.reason = permission.reason;
    }
    if (entry.name === 'browser_open' && entry.enabled) {
      try {
        const packageName = 'playwright';
        await import(packageName);
        entry.reason = undefined;
      } catch {
        entry.enabled = false;
        entry.reason = 'Playwright yüklü değil';
      }
    }
  }

  const servers = mcpServers(config);
  for (const [serverName, server] of Object.entries(servers)) {
    if (profile === 'safe') {
      definitions.push({
        name: `mcp_${serverName}`, description: `MCP sunucusu: ${serverName}`,
        schema: objectSchema({}), critical: true, enabled: false,
        reason: 'safe profili MCP sunucularını başlatmaz', execute: async () => '',
      });
      continue;
    }
    const client = new StdioMcpClient(server.command, server.args, server.env);
    try {
      await client.start();
      const remoteTools = await client.listTools();
      client.close();
      for (const remote of remoteTools) {
        const name = `mcp_${serverName}_${remote.name}`;
        definitions.push({
          name, description: remote.description ?? `MCP aracı ${remote.name}`,
          schema: (remote.inputSchema ?? objectSchema({})) as Record<string, unknown>,
          critical: true, enabled: true,
          execute: async args => {
            const callClient = new StdioMcpClient(server.command, server.args, server.env);
            try {
              await callClient.start();
              return await callClient.callTool(remote.name, args);
            } finally {
              callClient.close();
            }
          },
        });
      }
    } catch (error) {
      client.close();
      definitions.push({
        name: `mcp_${serverName}`, description: `MCP sunucusu: ${serverName}`,
        schema: objectSchema({}), critical: true, enabled: false,
        reason: `MCP başlatılamadı: ${(error as Error).message}`, execute: async () => '',
      });
    }
  }

  return definitions;
}

export function availableTools(tools: ToolDefinition[]): ToolDefinition[] {
  return tools.filter(tool => tool.enabled);
}

export function capabilitySummary(profile: PermissionProfile, tools: ToolDefinition[]): Capability[] {
  const known = new Map(tools.map(tool => [tool.name, tool]));
  return capabilityList(profile).map(capability => {
    const tool = known.get(capability.name);
    return tool ? { ...capability, enabled: tool.enabled, reason: tool.reason } : capability;
  }).concat(tools.filter(tool => tool.name.startsWith('termux_') || tool.name.startsWith('mcp_')).map(tool => ({
    name: tool.name, enabled: tool.enabled, reason: tool.reason, critical: tool.critical,
  })));
}
