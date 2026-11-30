import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { AppConfig } from '../config/app-config';
import { AiCompletion, AiProvider, AiRequest } from './ai.types';
import { MockAiProvider } from './providers/mock.provider';
import { OpenAiCompatibleProvider } from './providers/openai.provider';

@Injectable()
export class AiService implements OnModuleInit {
  private readonly logger = new Logger(AiService.name);
  private provider!: AiProvider;

  constructor(
    private readonly config: AppConfig,
    private readonly mockProvider: MockAiProvider,
    private readonly openAiProvider: OpenAiCompatibleProvider,
  ) {}

  onModuleInit(): void {
    this.provider = this.config.aiProvider === 'openai' ? this.openAiProvider : this.mockProvider;
    this.logger.log(
      `AI 供应商=${this.provider === this.mockProvider ? 'mock（内置规则引擎）' : `openai（${this.config.aiBaseUrl} / ${this.config.aiModel}）`}`,
    );
  }

  get providerName(): string {
    return this.provider?.model ?? 'unknown';
  }

  async complete(request: AiRequest): Promise<AiCompletion> {
    return this.provider.complete(request);
  }
}
