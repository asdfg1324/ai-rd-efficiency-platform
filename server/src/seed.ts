import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';
import { AppModule } from './app.module';
import { KnowledgeService } from './knowledge/knowledge.service';

/** 初始化团队规范知识库：读取 server/seeds/*.md 并切块向量化入库（npm run seed） */
async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  const knowledge = app.get(KnowledgeService);
  const seedDir = join(__dirname, '..', 'seeds');
  const existing = await knowledge.list();
  const files = readdirSync(seedDir).filter((file) => /\.(md|txt)$/i.test(file));

  for (const file of files) {
    const fullPath = join(seedDir, file);
    if (statSync(fullPath).isDirectory()) continue;
    if (existing.some((doc) => doc.fileName === file)) {
      Logger.log(`已存在，跳过：${file}`, 'Seed');
      continue;
    }
    const buffer = readFileSync(fullPath);
    const result = await knowledge.ingest({ originalname: file, buffer, size: buffer.length }, {});
    Logger.log(`已入库：${file}（${result.chunkCount} 块）`, 'Seed');
  }

  await app.close();
  Logger.log('知识库初始化完成', 'Seed');
}

main().catch((error) => {
  console.error('知识库初始化失败：', error);
  process.exit(1);
});
