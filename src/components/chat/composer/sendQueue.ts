import { registerChatSessionCleanup } from '@/providers/chat/chatExternalStore';

export interface IQueuedSendTask<TResult = unknown> {
  id: string;
  run: () => Promise<TResult>;
  resolve: (value: TResult) => void;
  reject: (reason: unknown) => void;
}

/**
 * Per-conversation sequential FIFO send queue.
 * Allows instant burst-sending (UI clears draft and renders optimistic bubbles
 * immediately on every Enter/tap) while guaranteeing HTTP POST requests for a
 * given conversation execute strictly in FIFO order so server ordering matches
 * the user's send sequence. Different conversations run concurrently.
 */
export class ConversationSendQueue {
  private queues = new Map<string, IQueuedSendTask[]>();
  private running = new Set<string>();
  private seq = 0;

  enqueue<TResult>(
    conversationId: string,
    run: () => Promise<TResult>,
  ): Promise<TResult> {
    this.seq += 1;
    const taskId = `send-task-${this.seq}`;
    return new Promise<TResult>((resolve, reject) => {
      const list = this.queues.get(conversationId) ?? [];
      list.push({
        id: taskId,
        run,
        resolve: resolve as (value: unknown) => void,
        reject,
      });
      this.queues.set(conversationId, list);
      void this.drain(conversationId);
    });
  }

  getPendingCount(conversationId: string): number {
    const queued = this.queues.get(conversationId)?.length ?? 0;
    return queued + (this.running.has(conversationId) ? 1 : 0);
  }

  clearAll(): void {
    const lists = Array.from(this.queues.values());
    for (let i = 0; i < lists.length; i += 1) {
      for (const task of lists[i]) {
        task.reject(new Error('Send queue cleared'));
      }
    }
    this.queues.clear();
    this.running.clear();
  }

  private async drain(conversationId: string): Promise<void> {
    if (this.running.has(conversationId)) return;
    this.running.add(conversationId);
    try {
      let list = this.queues.get(conversationId);
      while (list && list.length > 0) {
        const task = list.shift();
        if (!task) break;
        try {
          const result = await task.run();
          task.resolve(result);
        } catch (err) {
          task.reject(err);
        }
        list = this.queues.get(conversationId);
      }
      this.queues.delete(conversationId);
    } finally {
      this.running.delete(conversationId);
    }
  }
}

export const chatTextSendQueue = new ConversationSendQueue();

registerChatSessionCleanup(() => {
  chatTextSendQueue.clearAll();
});
