/** 规范文档切块：500 字/块，块间重叠 50 字，优先落在段落/句号边界（FR-09） */
export const DEFAULT_CHUNK_SIZE = 500;
export const DEFAULT_CHUNK_OVERLAP = 50;

export function chunkText(raw: string, size = DEFAULT_CHUNK_SIZE, overlap = DEFAULT_CHUNK_OVERLAP): string[] {
  const text = String(raw ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!text) return [];
  if (text.length <= size) return [text];
  if (overlap >= size) throw new Error('overlap 必须小于 chunkSize');

  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    let end = Math.min(start + size, text.length);
    if (end < text.length) {
      const boundary = findBoundary(text, start + Math.floor(size * 0.6), end);
      if (boundary > start) end = boundary;
    }
    const content = text.slice(start, end).trim();
    if (content) chunks.push(content);
    if (end >= text.length) break;
    start = Math.max(end - overlap, start + 1);
  }

  return chunks;
}

function findBoundary(text: string, from: number, to: number): number {
  for (let i = to; i > from; i -= 1) {
    const char = text[i - 1];
    if (char === '\n' || char === '。' || char === '！' || char === '？') return i;
  }
  return to;
}
