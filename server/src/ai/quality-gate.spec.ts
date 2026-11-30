import type { ReviewIssue } from './output.schema';
import {
  applyQualityGate,
  categoryStatOf,
  computeIssueDensity,
  densityWarning,
  isLocatable,
  severityStatOf,
} from './quality-gate';

const CODE = [
  'const app = Vue.createApp({',
  '  data() { return { list: [] }; },',
  '  methods: {',
  '    renderList(items) {',
  "      this.$el.innerHTML = '<ul>' + items.join('') + '</ul>';",
  '    },',
  '  },',
  '});',
  'app.mount("#app");',
].join('\n');

function issue(location: string, severity: ReviewIssue['severity'] = 'high'): ReviewIssue {
  return {
    severity,
    location,
    category: '安全',
    issue: '直接拼接 HTML',
    suggestion: '使用文本插值替代 innerHTML',
    ruleRef: '《前端安全评审清单》禁止 innerHTML 拼接用户输入',
  };
}

describe('isLocatable 建议可定位性校验（6.4 质量兜底）', () => {
  it('行号在代码范围内视为可定位', () => {
    expect(isLocatable('L5', CODE)).toBe(true);
    expect(isLocatable('第 5 行', CODE)).toBe(true);
    expect(isLocatable('line 9', CODE)).toBe(true);
  });

  it('行号超出代码总行数则不可定位', () => {
    expect(isLocatable('L999', CODE)).toBe(false);
  });

  it('函数名 / 变量名可定位', () => {
    expect(isLocatable('renderList 方法', CODE)).toBe(true);
    expect(isLocatable('app.mount 调用', CODE)).toBe(true);
  });

  it('HTML 标签可定位', () => {
    expect(isLocatable('<ul> 列表渲染', CODE)).toBe(true);
  });

  it('空定位或完全无关的描述不可定位', () => {
    expect(isLocatable('', CODE)).toBe(false);
    expect(isLocatable('整体架构不合理', CODE)).toBe(false);
  });
});

describe('applyQualityGate 丢弃不可定位建议', () => {
  it('保留可定位建议并统计丢弃数量', () => {
    const issues = [issue('L5'), issue('renderList'), issue('整体架构不合理'), issue('')];
    const result = applyQualityGate(issues, CODE);
    expect(result.issues).toHaveLength(2);
    expect(result.dropped).toBe(2);
  });

  it('全部可定位时不丢弃', () => {
    const result = applyQualityGate([issue('L2'), issue('<ul>')], CODE);
    expect(result.dropped).toBe(0);
  });

  it('空输入返回空结果', () => {
    expect(applyQualityGate([], CODE)).toEqual({ issues: [], dropped: 0 });
  });
});

describe('问题密度与过度严格告警', () => {
  it('按「问题数 / 千行」计算并保留两位小数', () => {
    expect(computeIssueDensity(3, 'x\n'.repeat(99) + 'x')).toBe(30);
    expect(computeIssueDensity(2, CODE)).toBe(222.22);
  });

  it('问题数少于 3 条不告警（避免小样本误判）', () => {
    expect(densityWarning(2, 'x\n'.repeat(200), 30)).toBeNull();
  });

  it('代码少于 50 行不告警', () => {
    expect(densityWarning(10, 'x\n'.repeat(20), 30)).toBeNull();
  });

  it('密度高于阈值时提示评审可能过度严格', () => {
    const message = densityWarning(20, 'x\n'.repeat(99) + 'x', 30);
    expect(message).toContain('过度严格');
    expect(message).toContain('200');
  });

  it('密度低于阈值时不告警', () => {
    expect(densityWarning(4, 'x\n'.repeat(400), 30)).toBeNull();
  });
});

describe('统计聚合（看板取数复用）', () => {
  it('分类统计固定四类且累加正确', () => {
    const stat = categoryStatOf([
      { ...issue('L1'), category: '安全' },
      { ...issue('L2'), category: '性能' },
      { ...issue('L3'), category: '性能' },
    ]);
    expect(stat).toEqual({ 规范: 0, 性能: 2, 安全: 1, 潜在bug: 0 });
  });

  it('严重等级统计覆盖 high / medium / low', () => {
    expect(severityStatOf([issue('L1', 'high'), issue('L2', 'low'), issue('L3', 'low')])).toEqual({
      high: 1,
      medium: 0,
      low: 2,
    });
  });
});
