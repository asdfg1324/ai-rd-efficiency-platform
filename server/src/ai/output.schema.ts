import { z } from 'zod';
import { TaskType } from '../tasks/task-state';

export function normalizeSeverity(raw: unknown): string {
  const value = String(raw ?? '').trim().toLowerCase();
  if (['high', 'h', 'critical', '高', '高危', '严重'].includes(value)) return 'high';
  if (['medium', 'mid', 'm', '中', '中等', '一般'].includes(value)) return 'medium';
  if (['low', 'l', '低', '轻微', '提示'].includes(value)) return 'low';
  return 'medium';
}

export function normalizeCategory(raw: unknown): string {
  const value = String(raw ?? '').trim();
  if (value.includes('安全') || /security/i.test(value)) return '安全';
  if (value.includes('性能') || /performance/i.test(value)) return '性能';
  if (value.includes('bug') || value.includes('缺陷') || value.includes('潜在')) return '潜在bug';
  if (value.includes('规范') || /style|lint/i.test(value)) return '规范';
  return '规范';
}

const issueSchema = z.object({
  severity: z.preprocess((v) => normalizeSeverity(v), z.enum(['high', 'medium', 'low'])),
  location: z.string().min(1, 'location 不能为空'),
  category: z.preprocess((v) => normalizeCategory(v), z.enum(['规范', '性能', '安全', '潜在bug'])),
  issue: z.string().min(1, 'issue 不能为空'),
  suggestion: z.string().min(1, 'suggestion 不能为空'),
  ruleRef: z.string().optional().default(''),
});

export type ReviewIssue = z.infer<typeof issueSchema>;

const issuesPayload = z.preprocess((value) => {
  if (Array.isArray(value)) return value;
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    for (const key of ['issues', 'data', 'result', 'items']) {
      if (Array.isArray(obj[key])) return obj[key];
    }
  }
  return value;
}, z.array(issueSchema));

const unitFileSchema = z.preprocess((value) => {
  if (typeof value === 'string') return { path: 'generated.test.ts', content: value };
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    return {
      path: typeof obj.path === 'string' ? obj.path : 'generated.test.ts',
      content: typeof obj.content === 'string' ? obj.content : String(obj.code ?? ''),
    };
  }
  return value;
}, z.object({ path: z.string().min(1), content: z.string().min(1) }));

const unitPayload = z.preprocess((value) => {
  if (typeof value === 'string') return { files: [{ path: 'generated.test.ts', content: value }] };
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (Array.isArray(obj.files)) return { files: obj.files };
    if (typeof obj.code === 'string') return { files: [{ path: 'generated.test.ts', content: obj.code }] };
    if (typeof obj.content === 'string') return { files: [{ path: 'generated.test.ts', content: obj.content }] };
  }
  return value;
}, z.object({ files: z.array(unitFileSchema).min(1, '至少需要 1 个测试文件') }));

export type UnitTestPayload = z.infer<typeof unitPayload>;

export type ParsedOutput =
  | { kind: 'issues'; issues: ReviewIssue[] }
  | { kind: 'unit'; files: Array<{ path: string; content: string }> };

/** 从模型输出中抽取 JSON 片段（兼容 ```json 包裹与前后解释文字） */
export function extractJsonBlock(text: string): string {
  const raw = String(text ?? '').trim();
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fenced ? fenced[1].trim() : raw;

  const arrayStart = body.indexOf('[');
  const objectStart = body.indexOf('{');
  const useArray = arrayStart !== -1 && (objectStart === -1 || arrayStart < objectStart);

  if (useArray) {
    const end = body.lastIndexOf(']');
    if (end > arrayStart) return body.slice(arrayStart, end + 1);
  }
  if (objectStart !== -1) {
    const end = body.lastIndexOf('}');
    if (end > objectStart) return body.slice(objectStart, end + 1);
  }
  return body;
}

export function parseModelOutput(
  type: TaskType,
  raw: string,
): { ok: true; data: ParsedOutput } | { ok: false; error: string } {
  let json: unknown;
  try {
    json = JSON.parse(extractJsonBlock(raw));
  } catch (error) {
    return { ok: false, error: `JSON 解析失败：${(error as Error).message}` };
  }

  if (type === 'UNIT_TEST') {
    const result = unitPayload.safeParse(json);
    if (!result.success) return { ok: false, error: result.error.issues.map((i) => i.message).join('；') };
    return { ok: true, data: { kind: 'unit', files: result.data.files } };
  }

  const result = issuesPayload.safeParse(json);
  if (!result.success) return { ok: false, error: result.error.issues.map((i) => i.message).join('；') };
  return { ok: true, data: { kind: 'issues', issues: result.data } };
}
