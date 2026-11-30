import { chunkText, DEFAULT_CHUNK_OVERLAP, DEFAULT_CHUNK_SIZE } from './chunker';

describe('chunkText 规范切块（FR-09：500 字 / 块，重叠 50）', () => {
  it('空文本返回空数组', () => {
    expect(chunkText('')).toEqual([]);
    expect(chunkText('   \n  ')).toEqual([]);
    expect(chunkText(undefined as unknown as string)).toEqual([]);
  });

  it('短文本不切块，原样返回（去首尾空白）', () => {
    expect(chunkText('  Vue 组件必须使用 setup 语法  ')).toEqual(['Vue 组件必须使用 setup 语法']);
  });

  it('长文本按块大小切分，覆盖全部字符且无空洞', () => {
    const text = 'a'.repeat(1200);
    const chunks = chunkText(text, 500, 50);
    expect(chunks.length).toBe(3);
    expect(chunks.join('').length).toBeGreaterThanOrEqual(text.length);
    // 每块长度不超过 size
    chunks.forEach((chunk) => expect(chunk.length).toBeLessThanOrEqual(500));
  });

  it('相邻块保留重叠内容，保证语义不被截断', () => {
    const text = 'b'.repeat(1000);
    const chunks = chunkText(text, 500, 50);
    expect(chunks[0].slice(-50)).toBe(chunks[1].slice(0, 50));
  });

  it('优先在句号 / 换行处断开，避免切在句子中间', () => {
    const sentence = '这是一条规范。';
    const text = sentence.repeat(120);
    const chunks = chunkText(text, 500, 50);
    chunks.slice(0, -1).forEach((chunk) => {
      expect(chunk.endsWith('。') || chunk.endsWith('\n')).toBe(true);
    });
  });

  it('统一换行符（\\r\\n → \\n）', () => {
    const chunks = chunkText('第一行\r\n第二行\r第三行');
    expect(chunks).toEqual(['第一行\n第二行\n第三行']);
  });

  it('默认参数符合规格常量', () => {
    expect(DEFAULT_CHUNK_SIZE).toBe(500);
    expect(DEFAULT_CHUNK_OVERLAP).toBe(50);
  });

  it('overlap 不小于 chunkSize 时抛出明确错误', () => {
    expect(() => chunkText('x'.repeat(100), 50, 50)).toThrow('overlap 必须小于 chunkSize');
  });
});
