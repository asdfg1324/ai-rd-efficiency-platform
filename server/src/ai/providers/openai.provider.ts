import { Injectable } from '@nestjs/common';
import { estimateTokens } from '../../common/utils';
import { AppConfig } from '../../config/app-config';
import { AiCompletion, AiProvider, AiRequest } from '../ai.types';

/** OpenAI 兼容接口（OpenAI / 豆包方舟 / DeepSeek 均可，改 AI_BASE_URL 即可） */
@Injectable()
export class OpenAiCompatibleProvider implements AiProvider {
  readonly model: string;

  constructor(private readonly config: AppConfig) {
    this.model = config.aiModel;
  }

  async complete(request: AiRequest): Promise<AiCompletion> {
    const startedAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), request.timeoutMs);

    try {
      const response = await fetch(`${this.config.aiBaseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.config.aiApiKey}` },
        body: JSON.stringify({
          model: this.model,
          temperature: request.strict ? 0 : 0.2,
          max_tokens: 2000,
          messages: [
            { role: 'system', content: request.system },
            { role: 'user', content: request.user },
          ],
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const detail = await response.text();
        throw new Error(`AI 接口返回 ${response.status}：${detail.slice(0, 300)}`);
      }

      const payload = (await response.json()) as any;
      const content: string = payload?.choices?.[0]?.message?.content ?? '';
      if (!content.trim()) throw new Error('AI 返回内容为空');

      return {
        content,
        tokens: payload?.usage?.total_tokens ?? estimateTokens(request.system + request.user + content),
        model: payload?.model ?? this.model,
        latencyMs: Date.now() - startedAt,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
