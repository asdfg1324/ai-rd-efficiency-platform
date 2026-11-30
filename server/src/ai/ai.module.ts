import { Module } from '@nestjs/common';
import { AiService } from './ai.service';
import { MockAiProvider } from './providers/mock.provider';
import { OpenAiCompatibleProvider } from './providers/openai.provider';

@Module({
  providers: [MockAiProvider, OpenAiCompatibleProvider, AiService],
  exports: [AiService],
})
export class AiModule {}
