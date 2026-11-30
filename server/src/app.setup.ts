import { INestApplication } from '@nestjs/common';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { ResponseInterceptor } from './common/response.interceptor';

/** 全局装配：统一响应体 {code,data,message} + 统一异常过滤；main 与 e2e 共用，避免两套行为 */
export function applyAppSetup(app: INestApplication): INestApplication {
  app.enableCors({ origin: true });
  app.useGlobalInterceptors(new ResponseInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());
  return app;
}
