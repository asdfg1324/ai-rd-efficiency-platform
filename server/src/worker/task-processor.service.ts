import { Injectable, Logger } from '@nestjs/common';
import { AiService } from '../ai/ai.service';
import { KnowledgeSnippet } from '../ai/ai.types';
import { applyQualityGate, categoryStatOf, computeIssueDensity, densityWarning, severityStatOf } from '../ai/quality-gate';
import { parseModelOutput } from '../ai/output.schema';
import { buildPrompt } from '../ai/prompt.builder';
import { bizErrors } from '../common/biz.exception';
import { truncate } from '../common/utils';
import { AppConfig } from '../config/app-config';
import { KnowledgeService } from '../knowledge/knowledge.service';
import { PrismaService } from '../prisma/prisma.module';
import { Language, TaskType, normalizeLanguage } from '../tasks/task-state';

export interface TaskOutcome {
  rawOutput: string;
  parsedJson: unknown;
  isStructured: boolean;
  issueCount: number;
  severityHigh: number;
  categoryStat: Record<string, number> | null;
  qualityFlag: string | null;
  promptTokens: number;
}

/** 6.1 任务编排：检索 → 组装 prompt → 校验入库；解析失败重试 1 次（FR-07） */
@Injectable()
export class TaskProcessorService {
  private readonly logger = new Logger(TaskProcessorService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
    private readonly knowledge: KnowledgeService,
    private readonly config: AppConfig,
  ) {}

  async process(taskId: string): Promise<TaskOutcome> {
    const task = await this.prisma.task.findUnique({ where: { id: taskId } });
    if (!task) throw bizErrors.notFound(`任务 ${taskId} 不存在`);

    const type = task.type as TaskType;
    const language = (normalizeLanguage(task.language) ?? 'js') as Language;
    const code = truncate(task.inputCode, this.config.maxInputChars);
    const docIds = (task.docIds as string[] | null) ?? [];

    const snippets: KnowledgeSnippet[] = await this.knowledge.retrieve({ type, language, code, topK: 5, docIds });

    const prompt = buildPrompt({ type, language, code, snippets });
    const completion = await this.ai.complete({ ...prompt, type, language, code, snippets, timeoutMs: this.config.aiTimeoutMs });

    let tokens = completion.tokens;
    let raw = completion.content;
    let parsed = parseModelOutput(type, raw);

    if (!parsed.ok) {
      this.logger.warn(`任务 ${taskId} 首次输出解析失败（${parsed.error}），严格模式重试`);
      const retryPrompt = buildPrompt({ type, language, code, snippets, strict: true });
      const retryCompletion = await this.ai.complete({
        ...retryPrompt,
        type,
        language,
        code,
        snippets,
        timeoutMs: this.config.aiTimeoutMs,
        strict: true,
      });
      tokens += retryCompletion.tokens;
      raw = retryCompletion.content;
      parsed = parseModelOutput(type, raw);
    }

    if (!parsed.ok) {
      return {
        rawOutput: raw,
        parsedJson: null,
        isStructured: false,
        issueCount: 0,
        severityHigh: 0,
        categoryStat: null,
        qualityFlag: `AI 返回非结构化内容，已保留原文（${parsed.error}）`,
        promptTokens: tokens,
      };
    }

    if (parsed.data.kind === 'unit') {
      return {
        rawOutput: raw,
        parsedJson: parsed.data,
        isStructured: true,
        issueCount: 0,
        severityHigh: 0,
        categoryStat: null,
        qualityFlag: null,
        promptTokens: tokens,
      };
    }

    const gate = applyQualityGate(parsed.data.issues, code);
    const severity = severityStatOf(gate.issues);
    const categoryStat = categoryStatOf(gate.issues);
    const density = computeIssueDensity(gate.issues.length, code);
    const densityFlag = densityWarning(gate.issues.length, code, this.config.issueDensityThreshold);
    const qualityFlag =
      densityFlag ?? (gate.dropped > 0 ? `${gate.dropped} 条建议无法定位到代码位置，已丢弃` : null);

    return {
      rawOutput: raw,
      parsedJson: { kind: 'issues', issues: gate.issues, droppedCount: gate.dropped, density },
      isStructured: true,
      issueCount: gate.issues.length,
      severityHigh: severity.high,
      categoryStat,
      qualityFlag,
      promptTokens: tokens,
    };
  }
}
