import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** 全项目配置唯一出口：并发、超时、队列上限、token 上限、密度阈值全部可运维配置 */
@Injectable()
export class AppConfig {
  constructor(private readonly cfg: ConfigService) {}

  private num(key: string, fallback: number): number {
    const parsed = Number(this.cfg.get<string>(key));
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  get port(): number {
    return this.num('PORT', 3000);
  }

  get queueDriver(): 'memory' | 'redis' {
    const raw = (this.cfg.get<string>('QUEUE_DRIVER') ?? '').toLowerCase();
    if (raw === 'redis' || raw === 'memory') return raw as 'redis' | 'memory';
    return this.cfg.get<string>('REDIS_URL') ? 'redis' : 'memory';
  }

  get redisUrl(): string {
    return this.cfg.get<string>('REDIS_URL') ?? 'redis://127.0.0.1:6379';
  }

  get concurrency(): number {
    return Math.max(1, this.num('WORKER_CONCURRENCY', 2));
  }

  get queueMaxLength(): number {
    return Math.max(1, this.num('QUEUE_MAX_LENGTH', 100));
  }

  get aiProvider(): 'mock' | 'openai' {
    const raw = (this.cfg.get<string>('AI_PROVIDER') ?? 'auto').toLowerCase();
    if (raw === 'mock' || raw === 'openai') return raw as 'mock' | 'openai';
    return this.cfg.get<string>('AI_API_KEY') ? 'openai' : 'mock';
  }

  get aiBaseUrl(): string {
    return (this.cfg.get<string>('AI_BASE_URL') ?? 'https://api.openai.com/v1').replace(/\/$/, '');
  }

  get aiApiKey(): string {
    return this.cfg.get<string>('AI_API_KEY') ?? '';
  }

  get aiModel(): string {
    return this.cfg.get<string>('AI_MODEL') ?? 'gpt-4o-mini';
  }

  get aiTimeoutMs(): number {
    return this.num('AI_TIMEOUT_MS', 90_000);
  }

  get maxInputChars(): number {
    return this.num('AI_MAX_INPUT_CHARS', 20_000);
  }

  get retryLimit(): number {
    return this.num('RETRY_LIMIT', 3);
  }

  get issueDensityThreshold(): number {
    return this.num('ISSUE_DENSITY_THRESHOLD', 30);
  }
}
