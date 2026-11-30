import { ReviewIssue } from './output.schema';

/**
 * 6.4 质量兜底：
 * 1) 定位不到的建议直接丢弃；2) 问题密度超阈值提示"评审可能过度严格"
 */
export function isLocatable(location: string, code: string): boolean {
  if (!location) return false;
  const loc = location.trim();
  const totalLines = code.split('\n').length;

  const lineMatch = loc.match(/(?:^|[^A-Za-z])(?:L|line\s*|第)?\s*([0-9]{1,5})(?:\s*行)?/i);
  if (lineMatch) {
    const lineNumber = Number(lineMatch[1]);
    if (lineNumber >= 1 && lineNumber <= totalLines) return true;
  }

  const identifiers = loc.match(/[A-Za-z_$][\w$]*/g) ?? [];
  for (const identifier of identifiers) {
    if (identifier.length < 2) continue;
    const declared = new RegExp(`(?:function|const|let|var)\\s+${escapeRegExp(identifier)}\\b`).test(code);
    const called = new RegExp(`${escapeRegExp(identifier)}\\s*\\(`).test(code);
    if (declared || called) return true;
  }

  const tagMatch = loc.match(/<[A-Za-z][^>]{0,60}>/);
  if (tagMatch && code.includes(tagMatch[0])) return true;

  return false;
}

export function applyQualityGate(issues: ReviewIssue[], code: string): { issues: ReviewIssue[]; dropped: number } {
  const kept: ReviewIssue[] = [];
  let dropped = 0;
  for (const issue of issues) {
    if (isLocatable(issue.location, code)) kept.push(issue);
    else dropped += 1;
  }
  return { issues: kept, dropped };
}

export function computeIssueDensity(issueCount: number, code: string): number {
  const lines = Math.max(1, code.split('\n').length);
  return Number(((issueCount / lines) * 1000).toFixed(2));
}

export function densityWarning(issueCount: number, code: string, threshold: number): string | null {
  const lines = code.split('\n').length;
  if (issueCount < 3 || lines < 50) return null;
  const density = computeIssueDensity(issueCount, code);
  if (density <= threshold) return null;
  return `问题密度 ${density}/千行，高于阈值 ${threshold}，评审可能过度严格，请检查 prompt`;
}

export function categoryStatOf(issues: ReviewIssue[]): Record<string, number> {
  const stat: Record<string, number> = { 规范: 0, 性能: 0, 安全: 0, 潜在bug: 0 };
  for (const issue of issues) stat[issue.category] = (stat[issue.category] ?? 0) + 1;
  return stat;
}

export function severityStatOf(issues: ReviewIssue[]): { high: number; medium: number; low: number } {
  return {
    high: issues.filter((i) => i.severity === 'high').length,
    medium: issues.filter((i) => i.severity === 'medium').length,
    low: issues.filter((i) => i.severity === 'low').length,
  };
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
