import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.module';

const CATEGORY_NAMES = ['规范', '性能', '安全', '潜在bug'] as const;

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  /** FR-10：看板数据来自 count / groupBy / aggregate，不做逐条实时计算 */
  async summary(range = '7d') {
    const days = parseRange(range);
    const now = new Date();
    const from = startOfDay(now);
    from.setDate(from.getDate() - (days - 1));

    const where = { createdAt: { gte: from } };

    const [taskCount, statusGroups, durationAgg, results, languageGroups] = await Promise.all([
      this.prisma.task.count({ where }),
      this.prisma.task.groupBy({ by: ['status'], where, _count: { _all: true } }),
      this.prisma.task.aggregate({ where: { ...where, status: 'SUCCESS' }, _avg: { durationMs: true } }),
      this.prisma.taskResult.findMany({
        where: { task: { createdAt: { gte: from } } },
        select: { issueCount: true, severityHigh: true, categoryStat: true },
      }),
      this.prisma.task.groupBy({ by: ['language'], where, _count: { _all: true } }),
    ]);

    const successCount = countOf(statusGroups, 'SUCCESS');
    const failedCount = countOf(statusGroups, 'FAILED');
    const terminal = successCount + failedCount;
    const successRate = terminal === 0 ? 0 : Number(((successCount / terminal) * 100).toFixed(2));

    let blockedIssueCount = 0;
    let highSeverityCount = 0;
    const categoryTotals: Record<string, number> = { 规范: 0, 性能: 0, 安全: 0, 潜在bug: 0 };
    for (const item of results) {
      blockedIssueCount += item.issueCount ?? 0;
      highSeverityCount += item.severityHigh ?? 0;
      const stat = (item.categoryStat ?? {}) as Record<string, number>;
      for (const name of CATEGORY_NAMES) categoryTotals[name] += Number(stat[name] ?? 0);
    }

    return {
      range: `${days}d`,
      cards: {
        taskCount,
        successRate,
        avgDurationMs: Math.round(durationAgg._avg.durationMs ?? 0),
        blockedIssueCount,
        highSeverityCount,
      },
      trend: await this.trend14Days(now),
      category: CATEGORY_NAMES.map((name) => ({ name, value: categoryTotals[name] })),
      language: languageGroups.map((group) => ({ name: String(group.language), value: group._count._all })),
    };
  }

  private async trend14Days(now: Date): Promise<Array<{ date: string; count: number }>> {
    const days: Date[] = [];
    for (let i = 13; i >= 0; i -= 1) {
      const day = startOfDay(now);
      day.setDate(day.getDate() - i);
      days.push(day);
    }

    const counts = await Promise.all(
      days.map((day) => {
        const next = new Date(day);
        next.setDate(next.getDate() + 1);
        return this.prisma.task.count({ where: { createdAt: { gte: day, lt: next } } });
      }),
    );

    return days.map((day, index) => ({
      date: `${pad(day.getMonth() + 1)}-${pad(day.getDate())}`,
      count: counts[index],
    }));
  }
}

function parseRange(range: string): number {
  const matched = (range ?? '7d').toLowerCase().match(/(\d{1,2})d/);
  const days = matched ? Number(matched[1]) : 7;
  return Math.min(30, Math.max(1, days));
}

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function countOf(groups: Array<{ status: string; _count: { _all: number } }>, status: string): number {
  return groups.find((group) => String(group.status) === status)?._count._all ?? 0;
}

function pad(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}
