import { BizException, ErrorCode } from '../common/biz.exception';
import type { AppConfig } from '../config/app-config';
import { MemoryQueueDriver } from './drivers/memory-queue.driver';
import { QueueService } from './queue.service';

describe('MemoryQueueDriver', () => {
  it('FIFO 顺序取出，空队列返回 null', async () => {
    const driver = new MemoryQueueDriver();
    await driver.push('a');
    await driver.push('b');
    expect(await driver.length()).toBe(2);
    expect(await driver.pop()).toBe('a');
    expect(await driver.pop()).toBe('b');
    expect(await driver.pop()).toBeNull();
  });

  it('close 清空队列', async () => {
    const driver = new MemoryQueueDriver();
    await driver.push('a');
    await driver.close();
    expect(await driver.length()).toBe(0);
  });
});

function createQueue(maxLength: number): QueueService {
  const config = {
    queueDriver: 'memory',
    redisUrl: 'redis://127.0.0.1:6379',
    queueMaxLength: maxLength,
    concurrency: 2,
  } as unknown as AppConfig;
  return new QueueService(config);
}

describe('QueueService（FR-02 / 非功能：队列上限 100 → 5003）', () => {
  it('入队返回当前队列长度，长度可查询', async () => {
    const queue = createQueue(100);
    await queue.onModuleInit();
    expect(queue.driverName).toBe('memory');
    expect(await queue.enqueue('task-1')).toBe(1);
    expect(await queue.enqueue('task-2')).toBe(2);
    expect(await queue.length()).toBe(2);
    await queue.onModuleDestroy();
  });

  it('超过上限抛 5003，不静默丢弃', async () => {
    const queue = createQueue(2);
    await queue.onModuleInit();
    await queue.enqueue('task-1');
    await queue.enqueue('task-2');
    try {
      await queue.enqueue('task-3');
      throw new Error('应当抛出队列已满异常');
    } catch (error) {
      expect(error).toBeInstanceOf(BizException);
      expect((error as BizException).code).toBe(ErrorCode.QUEUE_FULL);
      expect((error as BizException).httpStatus).toBe(503);
    }
    expect(await queue.length()).toBe(2);
    await queue.onModuleDestroy();
  });

  it('并发消费：每个任务只被消费一次，并发数不超过配置', async () => {
    const queue = createQueue(100);
    await queue.onModuleInit();

    let concurrent = 0;
    let peak = 0;
    const handled: string[] = [];
    const finished = new Promise<void>((resolve) => {
      void queue.start(async (taskId) => {
        concurrent += 1;
        peak = Math.max(peak, concurrent);
        handled.push(taskId);
        await new Promise((r) => setTimeout(r, 80));
        concurrent -= 1;
        if (handled.length === 5) resolve();
      }, 2);
    });

    for (let i = 0; i < 5; i += 1) await queue.enqueue(`task-${i}`);
    await finished;
    await queue.onModuleDestroy();

    expect(handled.sort()).toEqual(['task-0', 'task-1', 'task-2', 'task-3', 'task-4']);
    expect(peak).toBeLessThanOrEqual(2);
  }, 15000);
});
