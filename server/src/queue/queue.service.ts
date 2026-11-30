import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { BizException, ErrorCode } from '../common/biz.exception';
import { sleep } from '../common/utils';
import { AppConfig } from '../config/app-config';
import { MemoryQueueDriver } from './drivers/memory-queue.driver';
import { QueueDriver } from './drivers/queue-driver.interface';
import { RedisQueueDriver } from './drivers/redis-queue.driver';

export type TaskHandler = (taskId: string) => Promise<void>;

@Injectable()
export class QueueService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name);
  private driver!: QueueDriver;
  private handler?: TaskHandler;
  private stopping = false;
  private readonly loops: Promise<void>[] = [];

  constructor(private readonly config: AppConfig) {}

  async onModuleInit(): Promise<void> {
    await this.initDriver();
  }

  private async initDriver(): Promise<void> {
    if (this.config.queueDriver === 'redis') {
      try {
        const driver = new RedisQueueDriver(this.config.redisUrl);
        await driver.ping();
        this.driver = driver;
      } catch (error) {
        this.logger.warn(`Redis 不可用（${(error as Error).message}），本次自动降级为内存队列`);
        this.driver = new MemoryQueueDriver();
      }
    } else {
      this.driver = new MemoryQueueDriver();
    }
    this.logger.log(`队列驱动=${this.driver.name}，上限=${this.config.queueMaxLength}`);
  }

  get driverName(): string {
    return this.driver?.name ?? 'unknown';
  }

  /** 入队；超过上限抛 5003，不静默丢弃 */
  async enqueue(taskId: string): Promise<number> {
    const length = await this.driver.length();
    if (length >= this.config.queueMaxLength) {
      throw new BizException(ErrorCode.QUEUE_FULL, `队列已满（上限 ${this.config.queueMaxLength}），请稍后重试`);
    }
    await this.driver.push(taskId);
    return length + 1;
  }

  async length(): Promise<number> {
    return this.driver.length();
  }

  /** 启动 N 个消费循环，N = 并发上限（默认 2） */
  async start(handler: TaskHandler, concurrency: number): Promise<void> {
    this.handler = handler;
    for (let i = 0; i < concurrency; i += 1) this.loops.push(this.loop(i));
    this.logger.log(`已启动 ${concurrency} 个 worker 消费循环`);
  }

  private async loop(index: number): Promise<void> {
    while (!this.stopping) {
      let taskId: string | null = null;
      try {
        taskId = await this.driver.pop();
      } catch (error) {
        this.logger.error(`worker-${index} 取任务失败：${(error as Error).message}`);
        await sleep(1000);
        continue;
      }
      if (!taskId) {
        await sleep(200);
        continue;
      }
      try {
        await this.handler?.(taskId);
      } catch (error) {
        this.logger.error(`worker-${index} 处理任务 ${taskId} 失败：${(error as Error).message}`);
      }
    }
  }

  async onModuleDestroy(): Promise<void> {
    this.stopping = true;
    await this.driver?.close();
    await Promise.allSettled(this.loops);
  }
}
