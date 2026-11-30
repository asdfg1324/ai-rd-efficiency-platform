export interface QueueDriver {
  readonly name: 'memory' | 'redis';
  push(taskId: string): Promise<void>;
  pop(): Promise<string | null>;
  length(): Promise<number>;
  close(): Promise<void>;
}
