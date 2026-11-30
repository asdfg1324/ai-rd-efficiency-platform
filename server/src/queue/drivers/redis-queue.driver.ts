import Redis from 'ioredis';
import { QueueDriver } from './queue-driver.interface';

const QUEUE_KEY = 'ai:rd:task:queue';

/** Redis 队列：LPUSH 入队 + BRPOP 阻塞取任务；幂等由数据库 RUNNING 原子锁保证 */
export class RedisQueueDriver implements QueueDriver {
  readonly name = 'redis' as const;
  private readonly client: Redis;

  constructor(url: string) {
    this.client = new Redis(url, { maxRetriesPerRequest: 1 });
  }

  async ping(): Promise<void> {
    await this.client.ping();
  }

  async push(taskId: string): Promise<void> {
    await this.client.lpush(QUEUE_KEY, taskId);
  }

  async pop(): Promise<string | null> {
    const result = await this.client.brpop(QUEUE_KEY, 1);
    return result ? result[1] : null;
  }

  async length(): Promise<number> {
    return this.client.llen(QUEUE_KEY);
  }

  async close(): Promise<void> {
    await this.client.quit();
  }
}
