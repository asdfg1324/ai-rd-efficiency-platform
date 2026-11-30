import { cosineSimilarity, EMBEDDING_DIMENSION, fnv1a, l2Normalize, LocalEmbedder, tokenize } from './embedding';

describe('LocalEmbedder 轻量向量化', () => {
  const embedder = new LocalEmbedder();

  it('向量维度固定 256', () => {
    expect(embedder.dimension).toBe(EMBEDDING_DIMENSION);
    expect(embedder.embed('Vue 组件禁止使用 v-html').length).toBe(256);
  });

  it('向量已 L2 归一化，模长约等于 1', () => {
    const vector = embedder.embed('禁止在模板中使用 v-html，存在 XSS 风险');
    const norm = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
    expect(norm).toBeCloseTo(1, 3);
  });

  it('相同文本相似度为 1，语义相近文本高于无关文本', () => {
    const base = embedder.embed('禁止使用 v-html 渲染用户输入，防止 XSS 注入');
    const same = embedder.embed('禁止使用 v-html 渲染用户输入，防止 XSS 注入');
    const related = embedder.embed('v-html 会导致 XSS 注入风险，请改用插值');
    const unrelated = embedder.embed('组件命名必须使用 PascalCase，文件名与组件名一致');

    expect(cosineSimilarity(base, same)).toBeGreaterThan(0.99);
    expect(cosineSimilarity(base, related)).toBeGreaterThan(cosineSimilarity(base, unrelated));
  });

  it('tokenize 同时产出英文单词与中文单字 / 双字', () => {
    const tokens = tokenize('Vue 组件 v-html 风险');
    expect(tokens).toContain('vue');
    expect(tokens).toContain('组');
    expect(tokens).toContain('组件');
  });

  it('fnv1a 对相同输入稳定，对不同输入分散', () => {
    expect(fnv1a('vue')).toBe(fnv1a('vue'));
    expect(fnv1a('vue')).not.toBe(fnv1a('react'));
    expect(fnv1a('vue')).toBeGreaterThanOrEqual(0);
  });

  it('l2Normalize 处理零向量的边界情况', () => {
    expect(l2Normalize([0, 0, 0])).toEqual([0, 0, 0]);
  });

  it('cosineSimilarity 对空向量 / 维度不一致返回 0', () => {
    expect(cosineSimilarity([], [1, 2])).toBe(0);
    expect(cosineSimilarity([1, 2], [1, 2, 3])).toBe(0);
    expect(cosineSimilarity([0, 0], [1, 1])).toBe(0);
  });
});
