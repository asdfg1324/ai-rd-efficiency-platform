/**
 * 慢速 OpenAI 兼容假服务（仅用于测试「AI 调用超时」这条链路，不参与业务）
 *
 * 用法：
 *   node docs/mock-slow-ai.js            # 默认监听 3999，每次请求延迟 5 秒返回
 *   SLOW_AI_PORT=4000 SLOW_AI_DELAY_MS=8000 node docs/mock-slow-ai.js
 *
 * 配合 server/.env 设置：
 *   AI_PROVIDER=openai
 *   AI_BASE_URL=http://127.0.0.1:3999/v1
 *   AI_API_KEY=test
 *   AI_MODEL=slow-mock
 *   AI_TIMEOUT_MS=1500
 * 重启后端后提交任意任务，任务应在约 1.5s 后变成 FAILED（AI 超时）。
 */
const http = require('http');

const PORT = Number(process.env.SLOW_AI_PORT || 3999);
const DELAY = Number(process.env.SLOW_AI_DELAY_MS || 5000);

http
  .createServer((req, res) => {
    req.resume();
    req.on('end', () => {
      setTimeout(() => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            model: 'slow-mock',
            choices: [{ message: { role: 'assistant', content: '[]' } }],
            usage: { total_tokens: 12 },
          }),
        );
      }, DELAY);
    });
  })
  .listen(PORT, '127.0.0.1', () => {
    console.log(`[slow-ai] http://127.0.0.1:${PORT}/v1/chat/completions 延迟 ${DELAY}ms 返回`);
  });
