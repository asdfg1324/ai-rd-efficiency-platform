import { Injectable } from '@nestjs/common';
import { KnowledgeSnippet } from '../ai/ai.types';
import { PrismaService } from '../prisma/prisma.module';
import { cosineSimilarity, LocalEmbedder } from './embedding';

export interface VectorSearchOptions {
  lang?: string | null;
  topK: number;
  docIds?: string[];
}

/** 向量库抽象：V1.0 为库内轻量向量，换 pgvector / Chroma 只需实现此接口 */
export interface VectorStore {
  readonly name: string;
  search(query: string, options: VectorSearchOptions): Promise<KnowledgeSnippet[]>;
}

@Injectable()
export class LocalVectorStore implements VectorStore {
  readonly name = 'local-in-table';
  private readonly embedder = new LocalEmbedder();

  constructor(private readonly prisma: PrismaService) {}

  async search(query: string, options: VectorSearchOptions): Promise<KnowledgeSnippet[]> {
    const { lang, topK, docIds } = options;
    const where: Record<string, unknown> = {};
    if (lang) where.OR = [{ lang }, { lang: null }];
    if (docIds?.length) where.docId = { in: docIds };

    const rows = await this.prisma.knowledgeChunk.findMany({
      where: where as any,
      include: { doc: { select: { title: true } } },
      take: 800,
    });

    const queryVector = this.embedder.embed(query);
    const scored = rows.map((row) => {
      const vector = row.embedding ? (JSON.parse(row.embedding) as number[]) : this.embedder.embed(row.content);
      const score = cosineSimilarity(queryVector, vector);
      return {
        score,
        snippet: {
          id: row.id,
          docId: row.docId,
          docTitle: row.doc.title,
          content: row.content,
          lang: row.lang,
          score: Number(score.toFixed(4)),
        } as KnowledgeSnippet,
      };
    });

    return scored
      .filter((item) => item.score > 0.02)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK)
      .map((item) => item.snippet);
  }
}
