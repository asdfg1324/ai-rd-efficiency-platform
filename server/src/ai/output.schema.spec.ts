import { extractJsonBlock, normalizeCategory, normalizeSeverity, parseModelOutput } from './output.schema';

describe('extractJsonBlock 抽取 JSON 片段', () => {
  it('兼容 ```json 围栏并剥离解释文字', () => {
    const raw = '评审完成，结果如下：\n```json\n[{"severity":"high"}]\n```\n以上。';
    expect(extractJsonBlock(raw)).toBe('[{"severity":"high"}]');
  });

  it('纯 JSON 数组原样返回', () => {
    expect(extractJsonBlock('  [1,2,3]  ')).toBe('[1,2,3]');
  });

  it('对象包裹时返回完整对象', () => {
    const raw = '模型说：{"issues":[]} 请参考';
    expect(extractJsonBlock(raw)).toBe('{"issues":[]}');
  });
});

describe('severity / category 归一化', () => {
  it('中文与英文严重等级都能识别', () => {
    expect(normalizeSeverity('高危')).toBe('high');
    expect(normalizeSeverity('H')).toBe('high');
    expect(normalizeSeverity('critical')).toBe('high');
    expect(normalizeSeverity('中')).toBe('medium');
    expect(normalizeSeverity('low')).toBe('low');
  });

  it('无法识别的严重等级默认为 medium，避免虚报高危', () => {
    expect(normalizeSeverity('unknown')).toBe('medium');
    expect(normalizeSeverity(undefined)).toBe('medium');
  });

  it('问题分类映射到四类固定枚举', () => {
    expect(normalizeCategory('安全漏洞')).toBe('安全');
    expect(normalizeCategory('security')).toBe('安全');
    expect(normalizeCategory('性能问题')).toBe('性能');
    expect(normalizeCategory('潜在 bug')).toBe('潜在bug');
    expect(normalizeCategory('代码规范')).toBe('规范');
    expect(normalizeCategory('乱七八糟')).toBe('规范');
  });
});

describe('parseModelOutput 结构化校验（FR-07）', () => {
  const validIssue = {
    severity: '高危',
    location: 'L12 renderList',
    category: '安全',
    issue: '使用 v-html 渲染用户输入',
    suggestion: '改用 {{ }} 插值或先做 sanitize',
    ruleRef: '《前端安全评审清单》禁止 v-html',
  };

  it('评审任务：标准 JSON 数组解析成功', () => {
    const result = parseModelOutput('CODE_REVIEW', JSON.stringify([validIssue]));
    expect(result.ok).toBe(true);
    if (result.ok && result.data.kind === 'issues') {
      expect(result.data.issues).toHaveLength(1);
      expect(result.data.issues[0].severity).toBe('high');
      expect(result.data.issues[0].category).toBe('安全');
    }
  });

  it('评审任务：兼容 { issues: [...] } 包裹', () => {
    const result = parseModelOutput('CODE_REVIEW', JSON.stringify({ issues: [validIssue] }));
    expect(result.ok).toBe(true);
    if (result.ok && result.data.kind === 'issues') {
      expect(result.data.issues).toHaveLength(1);
    }
  });

  it('评审任务：空数组表示无问题，属于合法输出', () => {
    const result = parseModelOutput('CODE_REVIEW', '[]');
    expect(result.ok).toBe(true);
    if (result.ok && result.data.kind === 'issues') {
      expect(result.data.issues).toEqual([]);
    }
  });

  it('评审任务：缺少必填字段时判定为非结构化', () => {
    const result = parseModelOutput('CODE_REVIEW', JSON.stringify([{ severity: 'high', location: 'L1' }]));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.length).toBeGreaterThan(0);
  });

  it('评审任务：非 JSON 文本解析失败并返回原因', () => {
    const result = parseModelOutput('CODE_REVIEW', '这段代码看起来没什么问题，建议保持现状。');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('JSON 解析失败');
  });

  it('单测任务：{ code } 形式自动包装为 generated.test.ts', () => {
    const code = "describe('sum', () => { it('1+1', () => expect(1 + 1).toBe(2)); });";
    const result = parseModelOutput('UNIT_TEST', JSON.stringify({ code }));
    expect(result.ok).toBe(true);
    if (result.ok && result.data.kind === 'unit') {
      expect(result.data.files).toHaveLength(1);
      expect(result.data.files[0].path).toBe('generated.test.ts');
      expect(result.data.files[0].content).toContain("describe('sum'");
    }
  });

  it('单测任务：纯字符串输出也能兜底解析', () => {
    const result = parseModelOutput('UNIT_TEST', JSON.stringify("it('works', () => expect(true).toBe(true));"));
    expect(result.ok).toBe(true);
    if (result.ok && result.data.kind === 'unit') {
      expect(result.data.files[0].content).toContain('works');
    }
  });

  it('单测任务：files 为空数组时校验失败', () => {
    const result = parseModelOutput('UNIT_TEST', JSON.stringify({ files: [] }));
    expect(result.ok).toBe(false);
  });

  it('缺陷扫描任务复用评审问题结构', () => {
    const result = parseModelOutput('BUG_SCAN', JSON.stringify([validIssue]));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.kind).toBe('issues');
  });
});
