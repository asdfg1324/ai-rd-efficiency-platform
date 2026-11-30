/** 轻量向量化：本地哈希向量，可离线、可单测；可无缝替换为 embedding API */
export const EMBEDDING_DIMENSION = 256;

export class LocalEmbedder {
  readonly dimension = EMBEDDING_DIMENSION;

  embed(text: string): number[] {
    const vector = new Array<number>(this.dimension).fill(0);
    for (const token of tokenize(text ?? '')) {
      vector[fnv1a(token) % this.dimension] += 1;
    }
    return l2Normalize(vector);
  }
}

export function tokenize(text: string): string[] {
  const normalized = text.toLowerCase();
  const tokens: string[] = [];

  const words = normalized.match(/[a-z0-9_$]{2,}/g) ?? [];
  tokens.push(...words);

  const cjk = normalized.match(/[\u4e00-\u9fa5]+/g) ?? [];
  for (const segment of cjk) {
    for (let i = 0; i < segment.length; i += 1) {
      tokens.push(segment[i]);
      if (i + 1 < segment.length) tokens.push(segment.slice(i, i + 2));
    }
  }

  return tokens;
}

export function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

export function l2Normalize(vector: number[]): number[] {
  const norm = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
  if (!norm) return vector;
  return vector.map((value) => Number((value / norm).toFixed(6)));
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a?.length || !b?.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (!normA || !normB) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}
