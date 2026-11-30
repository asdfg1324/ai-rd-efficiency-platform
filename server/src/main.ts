import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { applyAppSetup } from './app.setup';
import { AppConfig } from './config/app-config';

async function bootstrap() {
  const app = applyAppSetup(await NestFactory.create(AppModule));

  const config = app.get(AppConfig);
  await app.listen(config.port);
  Logger.log(
    `AI 研发效能平台后端已启动：http://localhost:${config.port}（队列=${config.queueDriver}，并发=${config.concurrency}）`,
    'Bootstrap',
  );
}

void bootstrap();
