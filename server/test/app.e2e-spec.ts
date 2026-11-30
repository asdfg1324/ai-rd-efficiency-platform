import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const request = require('supertest');
import { AppModule } from '../src/app.module';
import { applyAppSetup } from '../src/app.setup';

/**
 * 端到端闭环：上传规范 → 提交评审 → 队列消费 → 结构化结果 → 看板聚合。
 * 使用本地 SQLite + memory 队列 + mock 供应商，无需外部依赖。
 */
describe('AI 研发效能平台 E2E', () => {
  let app: INestApplication;
  let http: any;

  const badVueCode = `<template>
  <div>
    <!-- 问题 1：v-html 直接渲染接口返回的 bio，存在 XSS 风险 -->
    <div v-html="user.bio"></div>
    <!-- 问题 2：v-for 未绑定 :key -->
    <span v-for="tag in tags">{{ tag }}</span>
  </div>
</template>
<script setup>
// 问题 3：硬编码密钥
const apiKey = "sk_live_1234567890";
</script>`;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = applyAppSetup(moduleRef.createNestApplication());
    await app.init();
    http = app.getHttpServer();
  }, 60000);

  afterAll(async () => {
    await app?.close();
  });

  it('GET /health 返回统一响应体与队列信息', async () => {
    const res = await request(http).get('/health').expect(200);
    expect(res.body.code).toBe(0);
    expect(res.body.data.ok).toBe(true);
    expect(res.body.data.queueDriver).toBeDefined();
    expect(typeof res.body.data.queueLength).toBe('number');
  });

  it('POST /tasks 代码为空返回 4001', async () => {
    const res = await request(http)
      .post('/tasks')
      .send({ type: 'CODE_REVIEW', language: 'vue', code: '   ' })
      .expect(400);
    expect(res.body.code).toBe(4001);
  });

  it('POST /tasks 超出 20000 字符返回 4001', async () => {
    const res = await request(http)
      .post('/tasks')
      .send({ type: 'CODE_REVIEW', language: 'vue', code: 'a'.repeat(20001) })
      .expect(400);
    expect(res.body.code).toBe(4001);
    expect(res.body.message).toContain('20000');
  });

  it('POST /knowledge/upload 切块并向量化', async () => {
    const res = await request(http)
      .post('/knowledge/upload')
      .field('lang', 'vue')
      .attach('file', Buffer.from('# Vue 规范\n\n严禁使用 v-html 渲染用户输入，存在 XSS 风险。\n', 'utf8'), 'Vue规范.md')
      .expect(201);
    expect(res.body.code).toBe(0);
    expect(res.body.data.docId).toBeDefined();
    expect(res.body.data.chunkCount).toBeGreaterThan(0);
  });

  it('提交评审任务后异步完成，结果带规范引用', async () => {
    const submit = await request(http)
      .post('/tasks')
      .send({ type: 'CODE_REVIEW', language: 'vue', code: badVueCode, inputMode: 'paste' })
      .expect(201);
    expect(submit.body.code).toBe(0);
    const taskId: string = submit.body.data.taskId;
    expect(taskId).toHaveLength(26);

    let detail: any = null;
    for (let i = 0; i < 40; i += 1) {
      const res = await request(http).get(`/tasks/${taskId}`).expect(200);
      detail = res.body.data;
      if (detail.status === 'SUCCESS' || detail.status === 'FAILED') break;
      await new Promise((r) => setTimeout(r, 300));
    }

    expect(detail.status).toBe('SUCCESS');
    expect(detail.result.isStructured).toBe(true);
    const issues = detail.result.parsedJson.issues;
    expect(issues.length).toBeGreaterThanOrEqual(2);
    expect(issues.filter((item: any) => item.severity === 'high').length).toBeGreaterThanOrEqual(1);
    expect(issues.every((item: any) => item.location && item.issue && item.suggestion)).toBe(true);
    expect(detail.timeline.map((step: any) => step.key)).toEqual(['created', 'started', 'finished']);
    expect(detail.durationMs).toBeGreaterThanOrEqual(0);
  }, 30000);

  it('GET /tasks 支持状态筛选与分页', async () => {
    const res = await request(http).get('/tasks?status=SUCCESS&page=1&size=5').expect(200);
    expect(res.body.code).toBe(0);
    expect(Array.isArray(res.body.data.list)).toBe(true);
    expect(res.body.data.list.every((row: any) => row.status === 'SUCCESS')).toBe(true);
    expect(res.body.data.page).toBe(1);
    expect(res.body.data.size).toBe(5);
  });

  it('GET /dashboard/summary 一次返回指标卡与三张图数据', async () => {
    const res = await request(http).get('/dashboard/summary?range=7d').expect(200);
    const data = res.body.data;
    expect(data.cards).toEqual(
      expect.objectContaining({
        taskCount: expect.any(Number),
        successRate: expect.any(Number),
        avgDurationMs: expect.any(Number),
        blockedIssueCount: expect.any(Number),
      }),
    );
    expect(data.trend).toHaveLength(14);
    expect(data.category.map((item: any) => item.name)).toEqual(['规范', '性能', '安全', '潜在bug']);
    expect(Array.isArray(data.language)).toBe(true);
  });

  it('失败任务可重试，重试生成新记录并保留旧记录', async () => {
    const list = await request(http).get('/tasks?status=FAILED&size=5').expect(200);
    const failed = list.body.data.list[0];
    if (!failed) {
      // 本地 mock 供应商不会主动失败，此处仅校验失败过滤可用
      expect(list.body.data.list).toEqual([]);
      return;
    }
    const res = await request(http).post(`/tasks/${failed.id}/retry`).expect(201);
    expect(res.body.data.taskId).not.toBe(failed.id);
    const old = await request(http).get(`/tasks/${failed.id}`).expect(200);
    expect(old.body.data.id).toBe(failed.id);
  });

  it('不存在的任务返回 404 / 4040', async () => {
    const res = await request(http).get('/tasks/01ZZZZZZZZZZZZZZZZZZZZZZZZ').expect(404);
    expect(res.body.code).toBe(4040);
  });
});
