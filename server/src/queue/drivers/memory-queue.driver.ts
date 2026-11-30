import { QueueDriver } from './queue-driver.interface';

/** 内存队列：本地开发与单测环境使用，零外部依赖；进程重启后由数据库状态补偿恢复 */
export class MemoryQueueDriver implements QueueDriver {
  readonly name = 'memory' as const;
  private readonly queue: string[] = [];

  async push(taskId: string): Promise<void> {
    this.queue.push(taskId);
  }

  async pop(): Promise<string | null> {
    return this.queue.shift() ?? null;
  }

  async length(): Promise<number> {
    return this.queue.length;
  }

  async close(): Promise<void> {
    this.queue.length = 0;
  }
}
