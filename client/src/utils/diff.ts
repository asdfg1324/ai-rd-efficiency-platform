export interface DiffHunk {
  header: string;
  lines: string[];
  added: number;
  removed: number;
}

/** Diff 粘贴模式：按 @@ 切块解析（前端只做可视化与校验，完整文本仍提交后端） */
export function parseDiffHunks(text: string): DiffHunk[] {
  const rows = String(text ?? '').replace(/\r\n/g, '\n').split('\n');
  const hunks: DiffHunk[] = [];
  let current: DiffHunk | null = null;

  for (const row of rows) {
    if (row.startsWith('@@')) {
      if (current) hunks.push(current);
      current = { header: row.trim(), lines: [], added: 0, removed: 0 };
      continue;
    }
    if (!current) continue;
    current.lines.push(row);
    if (row.startsWith('+') && !row.startsWith('+++')) current.added += 1;
    if (row.startsWith('-') && !row.startsWith('---')) current.removed += 1;
  }

  if (current) hunks.push(current);
  return hunks;
}
