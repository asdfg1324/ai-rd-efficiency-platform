import dayjs from 'dayjs';

export function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  return dayjs(value).format('YYYY-MM-DD HH:mm:ss');
}

export function formatDuration(ms?: number | null): string {
  if (ms === null || ms === undefined) return '—';
  if (ms < 1000) return `${ms} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`;
  return `${(ms / 60_000).toFixed(1)} min`;
}

export const TYPE_LABEL: Record<string, string> = {
  CODE_REVIEW: '代码评审',
  UNIT_TEST: '生成单测',
  BUG_SCAN: '缺陷扫描',
};

export const LANGUAGE_LABEL: Record<string, string> = {
  js: 'JavaScript',
  ts: 'TypeScript',
  vue: 'Vue',
};

export const SEVERITY_LABEL: Record<string, string> = {
  high: '高危',
  medium: '中危',
  low: '低危',
};

export function typeLabel(type: string): string {
  return TYPE_LABEL[type] ?? type;
}

export function languageLabel(language: string): string {
  return LANGUAGE_LABEL[language] ?? language;
}

export function severityLabel(severity: string): string {
  return SEVERITY_LABEL[severity] ?? severity;
}
