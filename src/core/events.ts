import { EventEmitter } from 'node:events';
import type { RunEvent } from '../protocol/types.js';
import { appendRunEvent } from '../store/runs.js';

export class RunEvents extends EventEmitter {
  async publish(event: RunEvent): Promise<void> {
    await appendRunEvent(event);
    this.emit('event', event);
    this.emit(event.type, event);
  }
}
