import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ulid } from 'ulid';
import { BizException, ErrorCode } from '../common/biz.exception';
import { withTimeout } from '../common/utils';
import { AppConfig } from '../config/app-config';
import { PrismaService } from '../prisma/prisma.module';
import { QueueService } from '../queue/queue.service';
import { TaskProcessorService } from './task-processor.service';

/** worker：并发消费（默认 2）+ 原子加锁幂等 + 90s 超时 + 重启恢复 */
@Injectable()
export class WorkerService implements OnApplicationBootstrap {
  private readonly logger = new Logger(WorkerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService,
    private readonly processor: TaskProcessorService,
    private readonly config: AppConfig,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.recoverRunning();
    await this.queue.start((taskId) => this.handle(taskId), this.config.concurrency);
    this.logger.log(`worker 就绪：并发=${this.config.concurrency}，队列=${this.queue.driverName}`);
  }

  async recoverRunning(): Promise<number> {
    const stale = await this.prisma.task.findMany({ where: { status: 'RUNNING' }, select: { id: true } });
    if (stale.length === 0) return 0;

    await this.prisma.task.updateMany({
      where: { status: 'RUNNING' },
      data: { status: 'PENDING', startedAt: null, errorMessage: null, errorCode: null },
    });

    let requeued = 0;
    for (const item of stale) {
      try {
        await this.queue.enqueue(item.id);
        requeued += 1;
      } catch (error) {
        this.logger.warn(`重启恢复入队失败：${item.id}（${(error as Error).message}）`);
      }
    }
    this.logger.warn(`检测到 ${stale.length} 个中断任务，已重新入队 ${requeued} 个`);
    return requeued;
  }

  async handle(taskId: string): Promise<void> {
    const lock = await this.prisma.task.updateMany({
      where: { id: taskId, status: 'PENDING' },
      data: { status: 'RUNNING', startedAt: new Date() },
    });
    if (lock.count === 0) {
      this.logger.warn(`任务 ${taskId} 不是待执行状态，跳过（幂等保护）`);
      return;
    }

    const startedAt = Date.now();
    try {
      const outcome = await withTimeout(
        this.processor.process(taskId),
        this.config.aiTimeoutMs,
        () =>
          new BizException(
            ErrorCode.AI_TIMEOUT,
            `AI 调用超时（${Math.round(this.config.aiTimeoutMs / 1000)}s），任务已置为失败`,
          ),
      );
      const durationMs = Date.now() - startedAt;

      await this.prisma.$transaction(async (tx) => {
        await tx.taskResult.create({
          data: {
            id: ulid(),
            taskId,
            rawOutput: outcome.rawOutput,
            parsedJson: (outcome.parsedJson ?? undefined) as any,
            isStructured: outcome.isStructured,
            issueCount: outcome.issueCount,
            severityHigh: outcome.severityHigh,
            categoryStat: (outcome.categoryStat ?? undefined) as any,
            qualityFlag: outcome.qualityFlag,
          },
        });
        await tx.task.update({
          where: { id: taskId },
          data: {
            status: 'SUCCESS',
            finishedAt: new Date(),
            durationMs,
            promptTokens: outcome.promptTokens,
            errorMessage: null,
            errorCode: null,
          },
        });
      });

      this.logger.log(`任务 ${taskId} 成功：${durationMs}ms，问题数=${outcome.issueCount}`);
    } catch (error) {
      const durationMs = Date.now() - startedAt;
      const message = (error as Error)?.message ?? '未知错误';
      const errorCode = error instanceof BizException ? String(error.code) : '5000';

      await this.prisma.task
        .update({
          where: { id: taskId },
          data: {
            status: 'FAILED',
            finishedAt: new Date(),
            durationMs,
            errorMessage: message.slice(0, 500),
            errorCode,
          },
        })
        .catch((updateError) => {
          this.logger.error(`任务 ${taskId} 失败状态落库失败：${(updateError as Error).message}`);
        });

      this.logger.error(`任务 ${taskId} 失败：${message}`);
    }
  }
}
