export type Role = 'system' | 'user' | 'assistant';

export interface ChatMessage {
  role: Role;
  content: string;
}

export type ResponseMode = 'normal' | 'ultra';

export interface ModelRef {
  id: string;
  name: string;
  provider: string;
  category: 'text' | 'image' | 'audio';
  limit: 'limited' | 'unlimited';
  baseUrl?: string;
}

export type RunStatus = 'queued' | 'running' | 'waiting_approval' | 'done' | 'failed' | 'cancelled';

export interface Run {
  id: string;
  goal: string;
  model?: string;
  responseMode?: ResponseMode;
  profile: 'safe' | 'standard' | 'full';
  cwd: string;
  status: RunStatus;
  createdAt: string;
  updatedAt: string;
  error?: string;
  result?: string;
}

export interface ToolCall {
  callId: string;
  tool: string;
  args: Record<string, unknown>;
  thought?: string;
}

export interface Approval {
  runId: string;
  callId: string;
  tool: string;
  args: Record<string, unknown>;
}

export interface Capability {
  name: string;
  enabled: boolean;
  reason?: string;
  critical: boolean;
}

export type RunEvent =
  | { type: 'run.created'; runId: string; at: string }
  | { type: 'step'; runId: string; step: number; at: string; thought?: string }
  | { type: 'tool.call'; runId: string; call: ToolCall; at: string }
  | { type: 'approval.required'; runId: string; approval: Approval; at: string }
  | { type: 'approval.resolved'; runId: string; callId: string; decision: string; at: string }
  | { type: 'tool.result'; runId: string; callId: string; output: string; at: string }
  | { type: 'file.changed'; runId: string; path: string; at: string }
  | { type: 'run.done'; runId: string; result: string; at: string }
  | { type: 'run.failed'; runId: string; error: string; at: string }
  | { type: 'run.cancelled'; runId: string; at: string };
