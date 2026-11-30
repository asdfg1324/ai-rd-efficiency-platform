import { Module } from '@nestjs/common';
import { KnowledgeController } from './knowledge.controller';
import { KnowledgeService } from './knowledge.service';
import { LocalVectorStore } from './vector-store';

@Module({
  controllers: [KnowledgeController],
  providers: [KnowledgeService, LocalVectorStore],
  exports: [KnowledgeService],
})
export class KnowledgeModule {}
