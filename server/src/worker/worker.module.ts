import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { KnowledgeModule } from '../knowledge/knowledge.module';
import { TaskProcessorService } from './task-processor.service';
import { WorkerService } from './worker.service';

@Module({
  imports: [AiModule, KnowledgeModule],
  providers: [TaskProcessorService, WorkerService],
  exports: [TaskProcessorService, WorkerService],
})
export class WorkerModule {}
