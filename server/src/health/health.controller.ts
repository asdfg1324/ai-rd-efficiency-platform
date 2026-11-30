import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.module';
import { QueueService } from '../queue/queue.service';

@Controller()
export class HealthController {
  constructor(
    private readonly queue: QueueService,
    private readonly prisma: PrismaService,
  ) {}

  /** GET /health → { ok, queueLength }，附带队列驱动与数据库探活 */
  @Get('health')
  async check() {
    const queueLength = await this.queue.length();
    let database = 'up';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      database = 'down';
    }

    return {
      ok: database === 'up',
      queueLength,
      queueDriver: this.queue.driverName,
      database,
      uptimeMs: Math.round(process.uptime() * 1000),
    };
  }
}
