import { createInterface } from 'node:readline';
import type { ToolCall } from '../protocol/types.js';
import type { ApprovalDecision } from '../core/agent.js';
import { redactSecrets } from '../core/redact.js';

export function ask(question: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => rl.question(question, answer => {
    rl.close();
    resolve(answer.trim());
  }));
}

export async function readHidden(question: string): Promise<string> {
  const input = process.stdin;
  if (!input.isTTY || typeof input.setRawMode !== 'function') {
    return ask(`${question} `);
  }
  process.stdout.write(`${question} `);
  const readline = await import('node:readline');
  readline.emitKeypressEvents(input);
  input.setRawMode(true);
  input.resume();
  return new Promise(resolve => {
    let value = '';
    const finish = () => {
      input.off('keypress', onKey);
      input.setRawMode(false);
      process.stdout.write('\n');
      resolve(value);
    };
    const onKey = (character: string, key: { name?: string; ctrl?: boolean }) => {
      if (key.ctrl && key.name === 'c') {
        finish();
        return;
      }
      if (key.name === 'return') {
        finish();
        return;
      }
      if (key.name === 'backspace') {
        value = value.slice(0, -1);
        return;
      }
      if (character && !key.ctrl) value += character;
    };
    input.on('keypress', onKey);
  });
}

export async function promptApproval(call: ToolCall): Promise<ApprovalDecision> {
  const args = call.tool === 'shell_exec' && typeof call.args.command === 'string'
    ? JSON.stringify(redactSecrets(call.args.command))
    : redactSecrets(JSON.stringify(call.args));
  const answer = (await ask(`Onay gerekli: ${call.tool} ${args}  [e]vet / [h]ayır / [d]aima (bu oturum) `)).toLowerCase();
  if (answer === 'e' || answer === 'evet') return 'approve';
  if (answer === 'd' || answer === 'daima') return 'always';
  return 'deny';
}
