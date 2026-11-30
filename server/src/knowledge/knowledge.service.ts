import { Injectable, Logger } from '@nestjs/common';
import { ulid } from 'ulid';
import { KnowledgeSnippet } from '../ai/ai.types';
import { bizErrors } from '../common/biz.exception';
import { PrismaService } from '../prisma/prisma.module';
import { TaskType, normalizeLanguage } from '../tasks/task-state';
import { chunkText } from './chunker';
import { LocalEmbedder } from './embedding';
import { LocalVectorStore } from './vector-store';

export interface UploadedTextFile {
  originalname: string;
  buffer: Buffer;
  size: number;
}

const ALLOWED_EXTENSIONS = ['.md', '.txt'];

/** multipart 文件名由 busboy 以 latin1 解码，中文名需要转回 UTF-8 才能正确落库 */
function normalizeUploadName(name?: string): string {
  const raw = String(name ?? '').trim() || 'unknown.md';
  if (/[\u4e00-\u9fa5]/.test(raw)) return raw;
  const decoded = Buffer.from(raw, 'latin1').toString('utf8');
  return decoded.includes('\uFFFD') ? raw : decoded;
}
const MAX_FILE_BYTES = 2 * 1024 * 1024;

@Injectable()
export class KnowledgeService {
  private readonly logger = new Logger(KnowledgeService.name);
  private readonly embedder = new LocalEmbedder();

  constructor(
    private readonly prisma: PrismaService,
    private readonly vectorStore: LocalVectorStore,
  ) {}

  /** FR-09：上传 → 切块（500/50）→ 向量化 → 落库 */
  async ingest(
    file: UploadedTextFile,
    options: { title?: string; lang?: string } = {},
  ): Promise<{ docId: string; chunkCount: number }> {
    if (!file?.buffer?.length) throw bizErrors.validation('请选择要上传的规范文档');
    if (file.size > MAX_FILE_BYTES) throw bizErrors.validation('文件过大，单文件上限 2MB');

    const fileName = normalizeUploadName(file.originalname);
    const extension = fileName.slice(fileName.lastIndexOf('.')).toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(extension)) throw bizErrors.validation('仅支持 .md / .txt 规范文档');

    const text = file.buffer.toString('utf8');
    if (!text.trim()) throw bizErrors.validation('文档内容为空');
    const replacementRatio = (text.match(/\uFFFD/g)?.length ?? 0) / Math.max(1, text.length);
    if (replacementRatio > 0.01) throw bizErrors.validation('仅支持 UTF-8 编码的文本文件');

    const title = (options.title || fileName.replace(/\.(md|txt)$/i, '')).slice(0, 120);
    const lang = options.lang ? this.normalizeLang(options.lang) : this.detectLang(fileName);
    const chunks = chunkText(text);
    if (chunks.length === 0) throw bizErrors.validation('文档切块失败，请检查内容');

    const docId = ulid();
    await this.prisma.$transaction(async (tx) => {
      await tx.knowledgeDoc.create({ data: { id: docId, title, fileName, lang, chunkCount: chunks.length } });
      for (let index = 0; index < chunks.length; index += 1) {
        await tx.knowledgeChunk.create({
          data: {
            id: ulid(),
            docId,
            chunkIndex: index,
            content: chunks[index],
            lang,
            vectorId: `${docId}#${index}`,
            embedding: JSON.stringify(this.embedder.embed(chunks[index])),
          },
        });
      }
    });

    this.logger.log(`规范文档入库：${title}（${chunks.length} 块，lang=${lang ?? '通用'}）`);
    return { docId, chunkCount: chunks.length };
  }

  async list() {
    return this.prisma.knowledgeDoc.findMany({
      orderBy: { createdAt: 'desc' },
      select: { id: true, title: true, fileName: true, lang: true, chunkCount: true, createdAt: true },
    });
  }

  async remove(docId: string): Promise<{ ok: true }> {
    const doc = await this.prisma.knowledgeDoc.findUnique({ where: { id: docId } });
    if (!doc) throw bizErrors.notFound('规范文档不存在');
    await this.prisma.knowledgeDoc.delete({ where: { id: docId } });
    return { ok: true };
  }

  /** FR-06：按"语言 + 任务类型"召回 Top 5 规范片段 */
  async retrieve(input: {
    type: TaskType;
    language: string;
    code: string;
    topK?: number;
    docIds?: string[];
  }): Promise<KnowledgeSnippet[]> {
    const query = [this.typeKeywords(input.type), input.language, input.code.slice(0, 1000)].join('\n');
    return this.vectorStore.search(query, {
      lang: input.language,
      topK: input.topK ?? 5,
      docIds: input.docIds,
    });
  }

  private typeKeywords(type: TaskType): string {
    return {
      CODE_REVIEW: '代码评审 规范 安全 性能 潜在bug v-html eval innerHTML key console 类型',
      BUG_SCAN: '缺陷扫描 潜在bug 安全 空指针 异常 竞态 内存泄漏',
      UNIT_TEST: '单元测试 jest 用例 边界 异常 mock 断言',
    }[type];
  }

  private normalizeLang(raw: string): string | null {
    return normalizeLanguage(raw);
  }

  private detectLang(fileName: string): string | null {
    const name = fileName.toLowerCase();
    if (name.includes('vue')) return 'vue';
    if (name.includes('ts') || name.includes('typescript')) return 'ts';
    if (name.includes('js') || name.includes('javascript')) return 'js';
    return null;
  }

  get providerInfo(): string {
    return this.vectorStore.name;
  }
}
