import { z } from 'zod';
import { bizErrors } from '../../common/biz.exception';
import { INPUT_MODES, LANGUAGES, normalizeLanguage, TASK_STATUSES, TASK_TYPES, InputMode, Language, TaskStatus, TaskType } from '../task-state';

export interface CreateTaskInput {
  type: TaskType;
  language: Language;
  code: string;
  inputMode: InputMode;
  docIds: string[];
}

const createTaskSchema = z.object({
  type: z.enum(TASK_TYPES),
  language: z.string().min(1),
  code: z.string().min(1),
  inputMode: z.enum(INPUT_MODES).optional(),
  docIds: z.array(z.string().min(1)).max(20).optional(),
});

export function parseCreateTaskBody(body: unknown, maxChars: number): CreateTaskInput {
  const result = createTaskSchema.safeParse(body ?? {});
  if (!result.success) throw bizErrors.validation(formatZodError(result.error));

  const language = normalizeLanguage(result.data.language);
  if (!language) throw bizErrors.validation(`language 仅支持 ${LANGUAGES.join(' / ')}`);
  if (!result.data.code.trim()) throw bizErrors.validation('代码不能为空');
  if (result.data.code.length > maxChars) {
    throw bizErrors.validation(`代码长度 ${result.data.code.length} 字符，超过上限 ${maxChars}，请截断后再提交`);
  }

  return {
    type: result.data.type,
    language,
    code: result.data.code,
    inputMode: result.data.inputMode ?? 'paste',
    docIds: result.data.docIds ?? [],
  };
}

export interface ListTasksQuery {
  status?: TaskStatus;
  page: number;
  size: number;
}

export function parseListQuery(query: Record<string, unknown>): ListTasksQuery {
  const rawStatus = typeof query.status === 'string' ? query.status.trim().toUpperCase() : '';
  let status: TaskStatus | undefined;
  if (rawStatus) {
    if (!TASK_STATUSES.includes(rawStatus as TaskStatus)) {
      throw bizErrors.validation(`status 仅支持 ${TASK_STATUSES.join(' / ')}`);
    }
    status = rawStatus as TaskStatus;
  }

  const page = parsePositiveInt(query.page, 1, 'page');
  const size = parsePositiveInt(query.size, 10, 'size');
  if (size > 50) throw bizErrors.validation('size 上限为 50');
  return { status, page, size };
}

function parsePositiveInt(raw: unknown, fallback: number, field: string): number {
  if (raw === undefined || raw === null || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) throw bizErrors.validation(`${field} 必须是正整数`);
  return value;
}

function formatZodError(error: z.ZodError): string {
  return error.issues.map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`).join('；');
}
