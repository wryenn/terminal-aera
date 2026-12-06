import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { EventEmitter } from 'node:events';
import { createRun, getRun, getRunEvents, listRuns, writeRun } from '../store/runs.js';
import { readConfig } from '../store/config.js';
import { writeJson } from '../store/files.js';
import { storePaths } from '../store/paths.js';
import { capabilitySummary, toolDefinitions } from '../tools/index.js';
import { detectEnvironment } from '../core/env.js';
import { rollbackRun } from '../core/checkpoints.js';
import { RunEvents } from '../core/events.js';
import { appendRunEvent } from '../store/runs.js';
import { runAgent, type ApprovalDecision } from '../core/agent.js';
import { providerFor } from '../providers/index.js';
import { isDeviceToken } from '../core/devices.js';
import { redactSecrets } from '../core/redact.js';
import type { Run, RunEvent } from '../protocol/types.js';
import type { PermissionProfile } from '../core/permissions.js';

interface CoreCredentials {
  token: string;
  port?: number;
  host?: string;
}

export interface CoreServerOptions {
  port?: number;
  host?: string;
  token?: string;
  runExecutor?: (run: Run, callbacks: {
    approve: (call: { callId: string; tool: string; args: Record<string, unknown> }) => Promise<ApprovalDecision>;
    signal: AbortSignal;
    onEvent: (event: RunEvent) => void;
  }) => Promise<Run>;
}

export interface CoreServerHandle {
  server: ReturnType<typeof createServer>;
  port: number;
  token: string;
  close(): Promise<void>;
}

export async function ensureCoreCredentials(): Promise<CoreCredentials> {
  try {
    return JSON.parse(await readFile(storePaths.core, 'utf8')) as CoreCredentials;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    const credentials = { token: randomBytes(32).toString('base64url'), port: 7788, host: '127.0.0.1' };
    await writeJson(storePaths.core, credentials);
    return credentials;
  }
}

async function readBody(request: IncomingMessage): Promise<Record<string, unknown>> {
  let body = '';
  for await (const chunk of request) {
    body += chunk.toString();
    if (body.length > 1_000_000) throw new Error('İstek gövdesi çok büyük');
  }
  if (!body) return {};
  return JSON.parse(body) as Record<string, unknown>;
}

function json(response: ServerResponse, status: number, value: unknown): void {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  response.end(JSON.stringify(value));
}

function clientToken(request: IncomingMessage): string {
  const header = request.headers.authorization ?? '';
  return header.startsWith('Bearer ') ? header.slice(7) : '';
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

function terminal(event: RunEvent): boolean {
  return ['run.done', 'run.failed', 'run.cancelled'].includes(event.type);
}

function capProfile(requested: unknown, maximum: PermissionProfile): PermissionProfile {
  const rank: Record<PermissionProfile, number> = { safe: 0, standard: 1, full: 2 };
  const candidate: PermissionProfile = requested === 'safe' || requested === 'standard' || requested === 'full'
    ? requested : maximum;
  return rank[candidate] <= rank[maximum] ? candidate : maximum;
}

function lanAddresses(): string[] {
  return Object.values(networkInterfaces()).flatMap(items => (items ?? [])
    .filter(item => item.family === 'IPv4' && !item.internal)
    .map(item => item.address));
}

export function getLanAddresses(): string[] {
  return lanAddresses();
}

export async function createCoreServer(options: CoreServerOptions = {}): Promise<CoreServerHandle> {
  const credentials = await ensureCoreCredentials();
  const token = options.token ?? credentials.token;
  const host = options.host ?? '127.0.0.1';
  const events = new Map<string, EventEmitter>();
  const controllers = new Map<string, AbortController>();
  const pendingApprovals = new Map<string, { callId: string; resolve: (decision: ApprovalDecision) => void }>();
  const config = await readConfig();
  const env = await detectEnvironment();

  const broadcast = (event: RunEvent) => {
    events.get(event.runId)?.emit('event', event);
  };
  const persistAndBroadcast = async (event: RunEvent) => {
    await appendRunEvent(event);
    broadcast(event);
  };

  const execute = options.runExecutor ?? (async (run, callbacks) => {
    const selected = await providerFor(run.model);
    return runAgent({
      goal: run.goal, model: selected.model, provider: selected.provider,
      profile: run.profile, cwd: run.cwd, run, signal: callbacks.signal, approve: callbacks.approve,
      onEvent: callbacks.onEvent,
    });
  });

  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? '/', 'http://127.0.0.1');
      const allowedOrigins = config.core?.allowedOrigins ?? [];
      const origin = request.headers.origin;
      if (origin && allowedOrigins.includes(origin)) {
        response.setHeader('access-control-allow-origin', origin);
        response.setHeader('vary', 'origin');
        response.setHeader('access-control-allow-headers', 'authorization,content-type');
        response.setHeader('access-control-allow-methods', 'GET,POST,OPTIONS');
      }
      if (request.method === 'OPTIONS') {
        response.writeHead(204);
        response.end();
        return;
      }
      if (request.method === 'GET' && url.pathname === '/health') {
        json(response, 200, { ok: true });
        return;
      }
      const supplied = clientToken(request);
      const authenticated = safeEqual(supplied, token) || await isDeviceToken(supplied);
      if (!authenticated) {
        json(response, 401, { error: 'Yetkisiz' });
        return;
      }
      if (request.method === 'GET' && url.pathname === '/status') {
        const address = server.address();
        const boundPort = address && typeof address === 'object' ? address.port : options.port ?? 7788;
        json(response, 200, { ok: true, host, port: boundPort, runs: (await listRuns()).length });
        return;
      }
      if (request.method === 'GET' && url.pathname === '/capabilities') {
        const capabilitiesConfig = await readConfig();
        const profile = capabilitiesConfig.permissions?.profile ?? 'standard';
        const tools = await toolDefinitions(env, profile, capabilitiesConfig);
        json(response, 200, capabilitySummary(profile, tools));
        return;
      }
      if (request.method === 'GET' && url.pathname === '/runs') {
        json(response, 200, await listRuns());
        return;
      }
      if (request.method === 'POST' && url.pathname === '/runs') {
        const body = await readBody(request);
        if (typeof body.goal !== 'string' || !body.goal.trim()) {
          json(response, 400, { error: 'goal gerekli' });
          return;
        }
        const runConfig = await readConfig();
        const maximumProfile = runConfig.permissions?.profile ?? 'standard';
        const runProfile = capProfile(body.profile, maximumProfile);
        const selectedModel = typeof body.model === 'string' ? body.model : runConfig.defaultModel ?? runConfig.models?.[0]?.id;
        const run = await createRun({
          goal: redactSecrets(body.goal), model: selectedModel, profile: runProfile,
          cwd: typeof body.cwd === 'string' ? body.cwd : process.cwd(),
        });
        events.set(run.id, new EventEmitter());
        const controller = new AbortController();
        controllers.set(run.id, controller);
        void execute({ ...run, goal: body.goal }, {
          signal: controller.signal,
          approve: call => new Promise<ApprovalDecision>(resolve => {
            const finish = (decision: ApprovalDecision) => {
              controller.signal.removeEventListener('abort', cancel);
              pendingApprovals.delete(run.id);
              resolve(decision);
            };
            const cancel = () => {
              finish('deny');
            };
            pendingApprovals.set(run.id, { callId: call.callId, resolve: finish });
            controller.signal.addEventListener('abort', cancel, { once: true });
            if (controller.signal.aborted) cancel();
          }),
          onEvent: broadcast,
        }).catch(async error => {
          const current = await getRun(run.id);
          if (!current || ['done', 'failed', 'cancelled'].includes(current.status)) return;
          current.status = 'failed';
          current.error = redactSecrets((error as Error).message);
          await writeRun(current);
          await persistAndBroadcast({ type: 'run.failed', runId: run.id, error: current.error, at: new Date().toISOString() });
        }).finally(() => {
          controllers.delete(run.id);
          pendingApprovals.delete(run.id);
        });
        json(response, 202, run);
        return;
      }
      const runMatch = url.pathname.match(/^\/runs\/([^/]+)(?:\/(stream|approve|cancel|rollback))?$/);
      if (runMatch) {
        const id = decodeURIComponent(runMatch[1]!);
        const action = runMatch[2];
        const run = await getRun(id);
        if (!run) {
          json(response, 404, { error: 'Run bulunamadı' });
          return;
        }
        if (!action && request.method === 'GET') {
          json(response, 200, { run, events: await getRunEvents(id) });
          return;
        }
        if (action === 'stream' && request.method === 'GET') {
          await streamRun(response, id, events.get(id));
          return;
        }
        if (action === 'approve' && request.method === 'POST') {
          const body = await readBody(request);
          const pending = pendingApprovals.get(id);
          if (!pending || body.callId !== pending.callId) {
            json(response, 409, { error: 'Bekleyen onay bulunamadı' });
            return;
          }
          const decision = body.decision;
          if (!['approve', 'deny', 'always'].includes(String(decision))) {
            json(response, 400, { error: 'Geçersiz karar' });
            return;
          }
          pendingApprovals.delete(id);
          pending.resolve(decision as ApprovalDecision);
          json(response, 200, { ok: true });
          return;
        }
        if (action === 'cancel' && request.method === 'POST') {
          controllers.get(id)?.abort();
          json(response, 200, { ok: true });
          return;
        }
        if (action === 'rollback' && request.method === 'POST') {
          const paths = await rollbackRun(id);
          for (const path of paths) await persistAndBroadcast({ type: 'file.changed', runId: id, path, at: new Date().toISOString() });
          json(response, 200, { restored: paths });
          return;
        }
      }
      json(response, 404, { error: 'Bulunamadı' });
    } catch (error) {
      const status = error instanceof SyntaxError || error instanceof URIError ? 400 : 500;
      if (!response.headersSent) json(response, status, { error: (error as Error).message });
      else response.destroy(error as Error);
    }
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(options.port ?? credentials.port ?? 7788, host, () => {
      server.removeListener('error', reject);
      resolve();
    });
  });
  const address = server.address();
  const port = address && typeof address === 'object' ? address.port : options.port ?? 7788;
  return {
    server, port, token,
    close: () => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())),
  };
}

async function streamRun(response: ServerResponse, runId: string, emitter?: EventEmitter): Promise<void> {
  response.writeHead(200, {
    'content-type': 'text/event-stream; charset=utf-8',
    'cache-control': 'no-cache, no-transform',
    connection: 'keep-alive',
  });
  const sent = new Set<string>();
  let ended = false;
  let replaying = true;
  const live: RunEvent[] = [];
  const writeEvent = (event: RunEvent) => {
    const serialized = JSON.stringify(event);
    if (sent.has(serialized) || ended) return;
    sent.add(serialized);
    response.write(`data: ${serialized}\n\n`);
    if (terminal(event)) {
      ended = true;
      response.end();
    }
  };
  const listener = (event: RunEvent) => replaying ? live.push(event) : writeEvent(event);
  emitter?.on('event', listener);
  const historical = await getRunEvents(runId);
  for (const event of historical) writeEvent(event);
  replaying = false;
  for (const event of live) writeEvent(event);
  if (ended) emitter?.off('event', listener);
  else response.on('close', () => emitter?.off('event', listener));
}

export async function coreServerFromCli(lan = false): Promise<CoreServerHandle> {
  const credentials = await ensureCoreCredentials();
  const handle = await createCoreServer({ host: lan ? '0.0.0.0' : '127.0.0.1', port: credentials.port ?? 7788 });
  const updated = { ...credentials, host: lan ? '0.0.0.0' : '127.0.0.1', port: handle.port };
  await writeFile(storePaths.core, `${JSON.stringify(updated, null, 2)}\n`, { mode: 0o600 });
  await writeFile(storePaths.corePid, `${process.pid}\n`, { mode: 0o600 });
  return handle;
}

export async function coreTokenHash(token: string): Promise<string> {
  return createHash('sha256').update(token).digest('hex');
}
