import { Injectable } from '@nestjs/common';
import { estimateTokens } from '../../common/utils';
import { AiCompletion, AiProvider, AiRequest, KnowledgeSnippet } from '../ai.types';

type Severity = 'high' | 'medium' | 'low';
type Category = '规范' | '性能' | '安全' | '潜在bug';

interface LineContext {
  code: string;
  lines: string[];
  index: number;
}

interface MockRule {
  id: string;
  severity: Severity;
  category: Category;
  issue: string;
  suggestion: string;
  keywords: string[];
  test: (line: string, ctx: LineContext) => boolean;
}

const RULES: MockRule[] = [
  { id: 'no-eval', severity: 'high', category: '安全', issue: '直接使用 eval 执行字符串，存在代码注入风险', suggestion: '移除 eval，改用显式解析（JSON.parse）或白名单映射表', keywords: ['eval', '注入'], test: (line) => /\beval\s*\(/.test(line) },
  { id: 'no-new-function', severity: 'high', category: '安全', issue: 'new Function 等价于 eval，可被注入执行任意代码', suggestion: '改用静态函数或策略映射，禁止动态编译代码', keywords: ['eval', '注入', 'function'], test: (line) => /\bnew\s+Function\s*\(/.test(line) },
  { id: 'no-v-html', severity: 'high', category: '安全', issue: 'v-html 会把字符串当 HTML 渲染，未转义时存在 XSS 风险', suggestion: '优先使用插值 {{ }}；必须渲染富文本时先做 sanitize（如 DOMPurify）', keywords: ['v-html', 'xss', '转义'], test: (line) => /v-html/.test(line) },
  { id: 'no-innerhtml', severity: 'high', category: '安全', issue: '直接写 innerHTML 拼接内容，存在 XSS 与 DOM 覆盖风险', suggestion: '改用 textContent，或用组件 + 插值渲染', keywords: ['innerhtml', 'xss', 'dom'], test: (line) => /(?:innerHTML|outerHTML)\s*=/.test(line) },
  { id: 'no-document-api', severity: 'medium', category: '规范', issue: '在组件内直接使用 document API 操作 DOM，绕过了框架的渲染机制', suggestion: '使用模板 ref（Vue 的 ref / useTemplateRef）或响应式状态驱动视图', keywords: ['document', 'ref', 'dom'], test: (line) => /document\.(querySelector|getElementById|getElementsBy)/.test(line) },
  { id: 'no-var', severity: 'low', category: '规范', issue: '使用 var 声明变量，存在变量提升与作用域泄漏问题', suggestion: '使用 const，需要重新赋值时使用 let', keywords: ['var', 'const', 'let'], test: (line) => /\bvar\s+[A-Za-z_$]/.test(line) },
  { id: 'strict-equality', severity: 'low', category: '潜在bug', issue: '使用 == / != 会触发隐式类型转换，容易出现意外相等', suggestion: '统一使用 === / !==', keywords: ['===', '相等', '类型'], test: (line) => { const stripped = line.replace(/===|!==/g, ''); return /==|!=/.test(stripped) && !/=>/.test(line); } },
  { id: 'no-console', severity: 'low', category: '规范', issue: '提交代码中残留 console 调试语句', suggestion: '删除调试输出，或改用统一 logger 并按环境关闭', keywords: ['console', '日志'], test: (line) => /console\.(log|debug|info)\s*\(/.test(line) },
  { id: 'no-debugger', severity: 'high', category: '潜在bug', issue: '残留 debugger 会中断线上执行', suggestion: '提交前删除 debugger，并用 ESLint no-debugger 拦截', keywords: ['debugger', 'lint'], test: (line) => /\bdebugger\b/.test(line) },
  { id: 'v-for-key', severity: 'medium', category: '规范', issue: 'v-for 未绑定唯一 :key，列表更新时会出现复用错乱', suggestion: '为每一项绑定稳定唯一的 :key（业务 id，而不是 index）', keywords: ['v-for', 'key'], test: (line) => /v-for/.test(line) && !/:key/.test(line) },
  { id: 'v-for-index-key', severity: 'medium', category: '性能', issue: '用 index 作为 :key，插入/删除时会导致整段节点重建', suggestion: '改用业务唯一 id 作为 key', keywords: ['key', 'v-for'], test: (line) => /:key\s*=\s*"(?:index|idx|i)"/.test(line) },
  { id: 'watch-deep', severity: 'medium', category: '性能', issue: 'watch 开启 deep 会深度遍历对象，大对象场景下开销明显', suggestion: '改为监听具体字段，或使用 watchEffect + 精准依赖', keywords: ['watch', 'deep', '性能'], test: (line, ctx) => /deep\s*:\s*true/.test(line) && ctx.lines.slice(Math.max(0, ctx.index - 6), ctx.index + 1).some((l) => /watch\s*[:(]/.test(l) || /watch\(/.test(l)) },
  { id: 'promise-catch', severity: 'medium', category: '潜在bug', issue: 'Promise 链没有 catch，异常会变成未处理的 rejection', suggestion: '补充 .catch 或改用 try/await，并给出兜底 UI', keywords: ['catch', 'promise', '异常'], test: (line, ctx) => line.includes('.then(') && !ctx.code.includes('.catch(') },
  { id: 'no-any', severity: 'low', category: '规范', issue: '使用 any 会关闭类型检查，缺陷会推迟到运行时暴露', suggestion: '使用具体类型、unknown + 类型收窄，或泛型约束', keywords: ['any', '类型', 'unknown'], test: (line) => /:\s*any\b/.test(line) },
  { id: 'while-true', severity: 'high', category: '潜在bug', issue: 'while(true) 缺少明确出口，存在死循环风险', suggestion: '增加退出条件或最大重试次数', keywords: ['while', '循环', '死循环'], test: (line) => /while\s*\(\s*true\s*\)/.test(line) },
  { id: 'timer-in-loop', severity: 'medium', category: '性能', issue: '在循环中创建定时器，会堆积大量回调并造成内存压力', suggestion: '把定时器提到循环外，或统一用 requestAnimationFrame 批量处理', keywords: ['settimeout', '性能', '定时器'], test: (line, ctx) => /setTimeout|setInterval/.test(line) && ctx.lines.slice(Math.max(0, ctx.index - 6), ctx.index).some((l) => /\bfor\s*\(/.test(l)) },
  { id: 'json-parse-guard', severity: 'medium', category: '潜在bug', issue: 'JSON.parse 未做异常保护，非法字符串会直接抛错中断流程', suggestion: '用 try/catch 包裹并返回兜底值，或使用安全解析函数', keywords: ['json.parse', 'try', '异常'], test: (line, ctx) => /JSON\.parse\s*\(/.test(line) && !/\btry\b/.test(ctx.code) },
  { id: 'no-hardcoded-secret', severity: 'high', category: '安全', issue: '代码中硬编码密钥/口令，会随仓库泄露', suggestion: '改从环境变量或密钥管理服务读取，并加入 .gitignore', keywords: ['密钥', 'secret', '环境变量'], test: (line) => /(?:password|passwd|secret|apiKey|api_key|accessToken)\s*[:=]\s*['"][^'"]{4,}/i.test(line) },
];

/** 内置规则引擎：无需外部 API Key 即可跑通完整链路，用于本地开发与自动化测试 */
@Injectable()
export class MockAiProvider implements AiProvider {
  readonly model = 'mock-rule-engine-v1';

  async complete(request: AiRequest): Promise<AiCompletion> {
    const startedAt = Date.now();
    // 单测任务同样返回严格 JSON（files[]），保证与真实模型走同一条结构化校验链路
    const content =
      request.type === 'UNIT_TEST'
        ? JSON.stringify(
            {
              files: [
                {
                  path: 'index.test.ts',
                  content: this.buildUnitTests(request.code, request.language, request.snippets),
                },
              ],
            },
            null,
            2,
          )
        : JSON.stringify(this.scan(request.code, request.snippets), null, 2);

    return {
      content,
      tokens: estimateTokens(request.system + request.user + content),
      model: this.model,
      latencyMs: Date.now() - startedAt,
    };
  }

  private scan(code: string, snippets: KnowledgeSnippet[]): Array<Record<string, string>> {
    const lines = code.split('\n');
    const issues: Array<Record<string, string>> = [];
    const seen = new Set<string>();

    lines.forEach((line, index) => {
      const ctx: LineContext = { code, lines, index };
      for (const rule of RULES) {
        const key = `${rule.id}:${index + 1}`;
        if (seen.has(key)) continue;
        if (!rule.test(line, ctx)) continue;
        seen.add(key);
        issues.push({
          severity: rule.severity,
          location: `L${index + 1}`,
          category: rule.category,
          issue: `${rule.issue}（第 ${index + 1} 行：${line.trim().slice(0, 60)}）`,
          suggestion: rule.suggestion,
          ruleRef: this.findRuleRef(snippets, rule),
        });
      }
    });

    return issues.slice(0, 12);
  }

  private findRuleRef(snippets: KnowledgeSnippet[], rule: MockRule): string {
    for (const snippet of snippets) {
      const content = (snippet.content ?? '').toLowerCase();
      const hit = rule.keywords.find((keyword) => content.includes(keyword.toLowerCase()));
      if (!hit) continue;
      return `《${snippet.docTitle}》${this.quoteAround(snippet.content, hit)}`;
    }
    return '';
  }

  private quoteAround(content: string, keyword: string): string {
    const lower = content.toLowerCase();
    const at = lower.indexOf(keyword.toLowerCase());
    if (at < 0) return content.slice(0, 80);
    const start = Math.max(0, content.lastIndexOf('\n', at) + 1);
    let end = content.indexOf('\n', at);
    if (end < 0) end = Math.min(content.length, at + 100);
    const sentence = content.slice(start, end).trim();
    return sentence.length > 90 ? `${sentence.slice(0, 90)}…` : sentence;
  }

  /** 按导出函数签名生成 Jest 三段式用例（真实模型会生成带真实断言的用例） */
  private buildUnitTests(code: string, language: string, snippets: KnowledgeSnippet[]): string {
    const functions: Array<{ name: string; params: string[] }> = [];
    const declRe = /export\s+(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)/g;
    const arrowRe = /export\s+const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\(([^)]*)\)\s*=>/g;
    for (const re of [declRe, arrowRe]) {
      let match = re.exec(code);
      while (match) {
        functions.push({ name: match[1], params: splitParams(match[2]) });
        match = re.exec(code);
      }
    }

    const spec = snippets.find((s) => /jest|测试|单测/i.test(s.content));
    const header = [
      '// 自动生成的单元测试骨架（按导出函数签名推断入参）',
      '// 约定：外部依赖（网络/时间/存储）一律 mock，不允许真实请求',
      spec ? `// 依据规范：《${spec.docTitle}》` : '',
      "import { __FUNCS__ } from './index';",
    ]
      .filter(Boolean)
      .join('\n');

    if (functions.length === 0) {
      return `${header.replace('__FUNCS__', 'target')}\n\ndescribe('target', () => {\n  it('正常场景：导出函数可被调用', () => {\n    expect(typeof target).toBe('function');\n  });\n\n  it('边界场景：空入参不产生副作用', () => {\n    expect(() => {\n      try {\n        (target as any)();\n      } catch {\n        // 允许显式抛出的参数校验异常\n      }\n    }).not.toThrow();\n  });\n\n  it('异常场景：非法入参需有兜底处理', () => {\n    expect(() => {\n      try {\n        (target as any)(undefined);\n      } catch {\n        // 期望被校验拦截\n      }\n    }).not.toThrow();\n  });\n});\n`;
    }

    const blocks: string[] = [];
    for (const fn of functions.slice(0, 4)) {
      const normalArgs = fn.params.map((param) => sampleArg(param)).join(', ');
      const boundaryArgs = fn.params.map(() => '0 as any').join(', ');
      blocks.push(
        [
          `describe('${fn.name}', () => {`,
          `  it('正常场景：合法入参返回预期结果', async () => {`,
          `    const result = await Promise.resolve(${fn.name}(${normalArgs}));`,
          `    expect(result).toBeDefined();`,
          `  });`,
          ``,
          `  it('边界场景：最小/空入参不应抛异常', () => {`,
          `    expect(() => {`,
          `      try {`,
          `        ${fn.name}(${boundaryArgs});`,
          `      } catch {`,
          `        // 允许显式的参数校验异常`,
          `      }`,
          `    }).not.toThrow();`,
          `  });`,
          ``,
          `  it('异常场景：非法入参需有兜底处理', () => {`,
          `    expect(() => {`,
          `      try {`,
          `        (${fn.name} as any)(${fn.params.map(() => 'undefined').join(', ')});`,
          `      } catch {`,
          `        // 期望被参数校验拦截，不得抛出未捕获异常`,
          `      }`,
          `    }).not.toThrow();`,
          `  });`,
          `});`,
          ``,
        ].join('\n'),
      );
    }

    const importNames = functions.slice(0, 4).map((fn) => fn.name).join(', ');
    return `${header.replace('__FUNCS__', importNames)}\n\n${blocks.join('\n')}`.trimEnd() + '\n';
  }
}

function splitParams(params: string): string[] {
  return params
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => p.replace(/=.*/, '').trim());
}

function sampleArg(param: string): string {
  const name = param.replace(/[:?].*/, '').trim();
  const type = (param.split(':')[1] ?? '').trim();
  if (/number|num|count|index|page|age/i.test(type) || /^(a|b|c|n|i|j|x|y|count|num|index|page|id)$/i.test(name)) return '1';
  if (/string|text/i.test(type) || /name|text|title|msg|message|str/i.test(name)) return "'sample'";
  if (/boolean/i.test(type)) return 'true';
  if (/\[\]|array/i.test(type) || /list|arr|items/i.test(name)) return '[]';
  if (/object|record|interface/i.test(type) || /obj|data|payload|config/i.test(name)) return '{}';
  return '1 as any';
}
