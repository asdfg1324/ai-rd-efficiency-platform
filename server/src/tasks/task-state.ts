export const TASK_STATUSES = ['PENDING', 'RUNNING', 'SUCCESS', 'FAILED'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_TYPES = ['CODE_REVIEW', 'UNIT_TEST', 'BUG_SCAN'] as const;
export type TaskType = (typeof TASK_TYPES)[number];

export const LANGUAGES = ['js', 'ts', 'vue'] as const;
export type Language = (typeof LANGUAGES)[number];

export const INPUT_MODES = ['paste', 'diff'] as const;
export type InputMode = (typeof INPUT_MODES)[number];

export const ISSUE_SEVERITIES = ['high', 'medium', 'low'] as const;
export const ISSUE_CATEGORIES = ['规范', '性能', '安全', '潜在bug'] as const;

/** 状态机（FR-03）：PENDING → RUNNING → SUCCESS/FAILED，不可逆 */
const TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  PENDING: ['RUNNING'],
  RUNNING: ['SUCCESS', 'FAILED'],
  SUCCESS: [],
  FAILED: [],
};

export function canTransition(from: TaskStatus, to: TaskStatus): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

export function isTerminal(status: TaskStatus): boolean {
  return status === 'SUCCESS' || status === 'FAILED';
}

export function assertTransition(from: TaskStatus, to: TaskStatus): void {
  if (!canTransition(from, to)) throw new Error(`非法状态流转：${from} → ${to}`);
}

export function normalizeLanguage(raw: string): Language | null {
  const alias: Record<string, Language> = {
    javascript: 'js',
    js: 'js',
    jsx: 'js',
    typescript: 'ts',
    ts: 'ts',
    tsx: 'ts',
    vue: 'vue',
    vue3: 'vue',
  };
  return alias[String(raw ?? '').trim().toLowerCase()] ?? null;
}

export function labelOfStatus(status: TaskStatus): string {
  return { PENDING: '待执行', RUNNING: '执行中', SUCCESS: '成功', FAILED: '失败' }[status];
}
