import { Injectable, Logger } from '@nestjs/common';
import { ulid } from 'ulid';
import { bizErrors } from '../common/biz.exception';
import { AppConfig } from '../config/app-config';
import { PrismaService } from '../prisma/prisma.module';
import { QueueService } from '../queue/queue.service';
import { CreateTaskInput, ListTasksQuery } from './dto/create-task.dto';
import { isTerminal } from './task-state';

@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService,
    private readonly config: AppConfig,
  ) {}

  /** FR-01：只做校验 + 落库 + 入队，不等 AI */
  async create(input: CreateTaskInput): Promise<{ taskId: string }> {
    const queueLength = await this.queue.length();
    if (queueLength >= this.config.queueMaxLength) {
      throw bizErrors.queueFull(`队列已满（上限 ${this.config.queueMaxLength}），请稍后重试`);
    }

    const taskId = ulid();
    await this.prisma.task.create({
      data: {
        id: taskId,
        type: input.type,
        language: input.language,
        inputCode: input.code,
        inputMode: input.inputMode,
        status: 'PENDING',
        retryCount: 0,
        docIds: input.docIds.length ? (input.docIds as unknown as object) : undefined,
      },
    });

    try {
      await this.queue.enqueue(taskId);
    } catch {
      // 入队失败不留悬挂任务
      await this.prisma.task.update({
        where: { id: taskId },
        data: { status: 'FAILED', errorCode: '5003', errorMessage: '队列已满，任务入队失败', finishedAt: new Date() },
      });
      throw bizErrors.queueFull('队列已满，任务入队失败，请稍后重试');
    }

    this.logger.log(`任务入队：${taskId}（${input.type}/${input.language}）`);
    return { taskId };
  }

  async list(query: ListTasksQuery) {
    const where = query.status ? { status: query.status } : {};
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.task.count({ where: where as any }),
      this.prisma.task.findMany({
        where: where as any,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.size,
        take: query.size,
        include: { result: { select: { issueCount: true, severityHigh: true, isStructured: true } } },
      }),
    ]);

    return {
      list: rows.map((row) => ({
        id: row.id,
        type: row.type,
        language: row.language,
        status: row.status,
        retryCount: row.retryCount,
        createdAt: row.createdAt,
        startedAt: row.startedAt,
        finishedAt: row.finishedAt,
        durationMs: row.durationMs,
        errorMessage: row.errorMessage,
        issueCount: row.result?.issueCount ?? 0,
        severityHigh: row.result?.severityHigh ?? 0,
        isStructured: row.result?.isStructured ?? null,
      })),
      total,
      page: query.page,
      size: query.size,
    };
  }

  async detail(id: string) {
    const task = await this.prisma.task.findUnique({ where: { id }, include: { result: true } });
    if (!task) throw bizErrors.notFound(`任务 ${id} 不存在`);

    return {
      id: task.id,
      type: task.type,
      language: task.language,
      status: task.status,
      inputMode: task.inputMode,
      inputCode: task.inputCode,
      docIds: (task.docIds as string[] | null) ?? [],
      retryCount: task.retryCount,
      promptTokens: task.promptTokens,
      durationMs: task.durationMs,
      errorMessage: task.errorMessage,
      errorCode: task.errorCode,
      createdAt: task.createdAt,
      startedAt: task.startedAt,
      finishedAt: task.finishedAt,
      result: task.result
        ? {
            id: task.result.id,
            rawOutput: task.result.rawOutput,
            parsedJson: task.result.parsedJson,
            isStructured: task.result.isStructured,
            issueCount: task.result.issueCount,
            severityHigh: task.result.severityHigh,
            categoryStat: task.result.categoryStat,
            qualityFlag: task.result.qualityFlag,
            createdAt: task.result.createdAt,
          }
        : null,
      timeline: buildTimeline(task),
    };
  }

  /** FR-05：失败任务可重试，最多 3 次；生成新记录，旧记录保留 */
  async retry(id: string): Promise<{ taskId: string }> {
    const task = await this.prisma.task.findUnique({ where: { id } });
    if (!task) throw bizErrors.notFound(`任务 ${id} 不存在`);
    if (task.status !== 'FAILED') throw bizErrors.validation('仅失败任务可以重新执行');
    if (task.retryCount >= this.config.retryLimit) {
      throw bizErrors.validation(`最多重试 ${this.config.retryLimit} 次，该任务已达上限`);
    }
    if ((await this.queue.length()) >= this.config.queueMaxLength) {
      throw bizErrors.queueFull(`队列已满（上限 ${this.config.queueMaxLength}），请稍后重试`);
    }

    const newTaskId = ulid();
    await this.prisma.task.create({
      data: {
        id: newTaskId,
        type: task.type,
        language: task.language,
        inputCode: task.inputCode,
        inputMode: task.inputMode,
        status: 'PENDING',
        retryCount: task.retryCount + 1,
        docIds: task.docIds ?? undefined,
      },
    });
    await this.queue.enqueue(newTaskId);

    this.logger.log(`任务重试：${id} → ${newTaskId}（第 ${task.retryCount + 1} 次）`);
    return { taskId: newTaskId };
  }

  async remove(id: string): Promise<{ ok: true }> {
    const task = await this.prisma.task.findUnique({ where: { id } });
    if (!task) throw bizErrors.notFound(`任务 ${id} 不存在`);
    if (!isTerminal(task.status as any)) throw bizErrors.conflict('待执行 / 执行中的任务不可删除，请等待执行结束');
    await this.prisma.task.delete({ where: { id } });
    return { ok: true };
  }
}

function buildTimeline(task: { createdAt: Date; startedAt: Date | null; finishedAt: Date | null; status: string }) {
  return [
    { key: 'created', label: '创建任务', at: task.createdAt, done: true },
    { key: 'started', label: '开始执行', at: task.startedAt, done: Boolean(task.startedAt) },
    {
      key: 'finished',
      label: task.status === 'FAILED' ? '执行失败' : '执行完成',
      at: task.finishedAt,
      done: Boolean(task.finishedAt),
    },
  ];
}
