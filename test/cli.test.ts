import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { parseCliArgs } from '../src/cli/args.js';

const entry = resolve('src/cli/index.ts');

function runCli(args: string[], env: NodeJS.ProcessEnv): Promise<{ status: number | null; stdout: string; stderr: string }> {
  return new Promise((resolveResult, reject) => {
    const child = spawn(process.execPath, ['--import', 'tsx', entry, ...args], { env });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', chunk => { stdout += chunk; });
    child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; });
    child.once('error', reject);
    child.once('close', status => resolveResult({ status, stdout, stderr }));
  });
}

test('CLI help exposes the required command groups', () => {
  const result = spawnSync(process.execPath, ['--import', 'tsx', entry, '--help'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  for (const command of ['models', 'agent', 'core', 'sync', 'doctor', 'history', 'update']) assert.ok(result.stdout.includes(command));
  assert.match(result.stdout, /--ultra/);
});

test('CLI status works with isolated storage and explains AERA configuration', async () => {
  const isolatedHome = await mkdtemp(join(tmpdir(), 'aera-cli-'));
  try {
    const env = { ...process.env, AERA_HOME: isolatedHome };
    delete env.AERA_API_URL;
    const isolated = spawnSync(process.execPath, ['--import', 'tsx', entry, 'status', '--json'], { encoding: 'utf8', env });
    assert.equal(isolated.status, 0, isolated.stderr);
    const status = JSON.parse(isolated.stdout) as { aera: string; models: unknown[] };
    assert.match(status.aera, /AERA_API_URL/);
    assert.deepEqual(status.models, []);
  } finally {
    await rm(isolatedHome, { recursive: true, force: true });
  }
});

test('CLI parses common options without external dependencies', () => {
  assert.deepEqual(parseCliArgs(['agent', 'task', '--profile', 'safe', '--yes']), {
    profile: 'safe', yes: true, _: ['agent', 'task'],
  });
  assert.deepEqual(parseCliArgs(['chat', 'hello', '--bot', 'concise']), {
    bot: 'concise', _: ['chat', 'hello'],
  });
  assert.deepEqual(parseCliArgs(['agent', 'task', '--ultra']), {
    ultra: true, _: ['agent', 'task'],
  });
  for (const flag of ['--core', '--token', '--lan']) {
    assert.throws(() => parseCliArgs(['run', 'list', flag, 'value']), /--core\/--token\/--lan kaldırıldı: Core yalnız bu bilgisayarda \(127\.0\.0\.1\) çalışır\./);
  }
});

test('CLI persists Ultra mode through config set ultra on|off', async () => {
  const isolatedHome = await mkdtemp(join(tmpdir(), 'aera-cli-ultra-'));
  const env = { ...process.env, AERA_HOME: isolatedHome };
  try {
    const enabled = await runCli(['config', 'set', 'ultra', 'on'], env);
    assert.equal(enabled.status, 0, enabled.stderr);
    assert.match(enabled.stdout, /Ultra açık/);
    const enabledConfig = JSON.parse(await readFile(join(isolatedHome, 'config.json'), 'utf8')) as { responseMode: string };
    assert.equal(enabledConfig.responseMode, 'ultra');

    const disabled = await runCli(['config', 'set', 'ultra', 'off'], env);
    assert.equal(disabled.status, 0, disabled.stderr);
    const disabledConfig = JSON.parse(await readFile(join(isolatedHome, 'config.json'), 'utf8')) as { responseMode: string };
    assert.equal(disabledConfig.responseMode, 'normal');
  } finally {
    await rm(isolatedHome, { recursive: true, force: true });
  }
});

test('run list workspace files dispatches to the agent', async () => {
  const isolatedHome = await mkdtemp(join(tmpdir(), 'aera-cli-run-goal-'));
  let providerCalls = 0;
  let requestBody: Record<string, unknown> | undefined;
  const provider = createServer(async (request, response) => {
    providerCalls++;
    let body = '';
    for await (const chunk of request) body += chunk.toString();
    requestBody = JSON.parse(body) as Record<string, unknown>;
    response.writeHead(200, { 'content-type': 'text/event-stream' });
    const delta = { choices: [{ delta: { content: JSON.stringify({ final: 'Agent dispatched' }) } }] };
    response.end(`data: ${JSON.stringify(delta)}\n\ndata: [DONE]\n\n`);
  });
  provider.listen(0, '127.0.0.1');
  await once(provider, 'listening');
  const address = provider.address();
  assert.ok(address && typeof address === 'object');

  try {
    await writeFile(join(isolatedHome, 'config.json'), JSON.stringify({
      defaultModel: 'sentinel',
      models: [{
        id: 'sentinel',
        name: 'sentinel',
        provider: 'openai',
        category: 'text',
        model: 'sentinel',
        baseUrl: `http://127.0.0.1:${address.port}/v1`,
      }],
    }));
    const result = await runCli(
      ['run', 'list', 'workspace', 'files'],
      { ...process.env, AERA_HOME: isolatedHome },
    );
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Agent dispatched/);
    assert.equal(providerCalls, 1);
    const messages = requestBody?.messages as Array<{ role: string; content: string }>;
    assert.ok(messages.some(message => message.role === 'user' && message.content.includes('Görev: list workspace files')));
  } finally {
    await new Promise<void>((resolveClose, reject) => {
      provider.close(error => error ? reject(error) : resolveClose());
    });
    await rm(isolatedHome, { recursive: true, force: true });
  }
});

test('run list and run show with an id retain run-management behavior', async () => {
  const isolatedHome = await mkdtemp(join(tmpdir(), 'aera-cli-run-management-'));
  const previousHome = process.env.AERA_HOME;
  process.env.AERA_HOME = isolatedHome;
  try {
    const { createRun } = await import('../src/store/runs.js');
    const savedRun = await createRun({
      goal: 'saved run', profile: 'standard', cwd: isolatedHome,
    });
    const env = { ...process.env, AERA_HOME: isolatedHome };

    const listed = await runCli(['run', 'list'], env);
    assert.equal(listed.status, 0, listed.stderr);
    assert.match(listed.stdout, new RegExp(savedRun.id));

    const shown = await runCli(['run', 'show', savedRun.id], env);
    assert.equal(shown.status, 0, shown.stderr);
    const data = JSON.parse(shown.stdout) as { run: { id: string } };
    assert.equal(data.run.id, savedRun.id);
  } finally {
    if (previousHome === undefined) delete process.env.AERA_HOME;
    else process.env.AERA_HOME = previousHome;
    await rm(isolatedHome, { recursive: true, force: true });
  }
});

test('bare run retains the run-management usage instead of starting an empty agent goal', async () => {
  const isolatedHome = await mkdtemp(join(tmpdir(), 'aera-cli-run-empty-'));
  try {
    const result = await runCli(['run'], { ...process.env, AERA_HOME: isolatedHome });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Kullanım: aera run list\|show\|watch\|approve\|deny\|cancel\|rollback <id>/);
    assert.doesNotMatch(result.stderr, /Model ayarlı değil/);
  } finally {
    await rm(isolatedHome, { recursive: true, force: true });
  }
});

test('run cancel without an id shows run usage instead of dispatching an agent goal', async () => {
  const isolatedHome = await mkdtemp(join(tmpdir(), 'aera-cli-run-cancel-'));
  try {
    const result = await runCli(['run', 'cancel'], { ...process.env, AERA_HOME: isolatedHome });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Kullanım: aera run list\|show\|watch\|approve\|deny\|cancel\|rollback <id>/);
    assert.doesNotMatch(result.stderr, /Model ayarlı değil/);
  } finally {
    await rm(isolatedHome, { recursive: true, force: true });
  }
});

test('removed Core flags fail instead of being treated as prompt input', () => {
  const result = spawnSync(process.execPath, ['--import', 'tsx', entry, 'run', 'list', '--core', '1.2.3.4'], { encoding: 'utf8' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /--core\/--token\/--lan kaldırıldı: Core yalnız bu bilgisayarda \(127\.0\.0\.1\) çalışır\./);
});

test('removed device command is rejected without calling a provider', async () => {
  const isolatedHome = await mkdtemp(join(tmpdir(), 'aera-cli-device-'));
  let providerCalls = 0;
  const provider = createServer((_request, response) => {
    providerCalls++;
    response.writeHead(200, { 'content-type': 'text/event-stream' });
    response.end('data: [DONE]\n\n');
  });
  provider.listen(0, '127.0.0.1');
  await once(provider, 'listening');
  const address = provider.address();
  assert.ok(address && typeof address === 'object');

  try {
    await writeFile(join(isolatedHome, 'config.json'), JSON.stringify({
      defaultModel: 'sentinel',
      models: [{
        id: 'sentinel',
        name: 'sentinel',
        provider: 'openai',
        category: 'text',
        model: 'sentinel',
        baseUrl: `http://127.0.0.1:${address.port}/v1`,
      }],
    }));
    const result = await runCli(
      ['device', 'connect', '1.2.3.4', '--token', 'secret'],
      { ...process.env, AERA_HOME: isolatedHome },
    );
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /`aera device` kaldırıldı: telefon↔PC eşleştirmesi yok\. Telefonda web ya da Termux kullanın\./);
    assert.equal(providerCalls, 0);
  } finally {
    await new Promise<void>((resolveClose, reject) => {
      provider.close(error => error ? reject(error) : resolveClose());
    });
    await rm(isolatedHome, { recursive: true, force: true });
  }
});
