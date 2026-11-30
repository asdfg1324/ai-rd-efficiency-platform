import { Language, TaskType } from '../tasks/task-state';
import { KnowledgeSnippet } from './ai.types';

const REVIEW_SYSTEM = `你是一名资深前端代码评审专家。你只依据给定的团队规范与通用工程标准评审，不要臆造规范条目。
输出必须是 JSON 数组，每项含：severity(high/medium/low)、location(行号或函数名)、category(规范/性能/安全/潜在bug)、issue、suggestion、ruleRef(引用的规范条目原文片段)。
没有问题时返回空数组，不要为了凑数编造问题。
硬性约束：
1) location 必须能定位到具体代码位置，格式优先用 L<行号>（如 L12）或函数名；
2) ruleRef 必须来自下述"团队规范片段"，无法对应时写空字符串，禁止编造条目编号；
3) 只输出 JSON，不要解释、不要 Markdown 代码块。`;

const BUG_SCAN_SYSTEM = `你是一名资深前端缺陷扫描专家。逐行扫描给定代码中的潜在 bug、安全风险与性能隐患。
输出必须是 JSON 数组，每项含：severity(high/medium/low)、location(行号或函数名)、category(规范/性能/安全/潜在bug)、issue、suggestion、ruleRef(引用的规范条目原文片段)。
没有发现问题时返回空数组。硬性约束：location 必须可定位（优先 L<行号>）；ruleRef 只能引用"团队规范片段"原文或留空；只输出 JSON。`;

const UNIT_TEST_SYSTEM = `你是一名资深前端测试工程师，只为给定代码生成 Jest 单元测试。
必须遵守：
1) 使用 Jest，describe/it 嵌套组织；
2) 每个导出函数至少 1 个正常用例、1 个边界用例、1 个异常用例；
3) 不允许出现真实网络请求，外部依赖（axios / fetch / 数据库 / 时间）一律 mock；
4) 测试必须可直接被 Jest 执行。
输出必须是 JSON 对象：{"files":[{"path":"xxx.test.ts","content":"完整文件内容"}]}
只输出 JSON，不要解释。`;

const SCHEMA_HINT: Record<TaskType, string> = {
  CODE_REVIEW: `[{"severity":"high","location":"L12","category":"安全","issue":"...","suggestion":"...","ruleRef":"..."}]`,
  BUG_SCAN: `[{"severity":"high","location":"L12","category":"潜在bug","issue":"...","suggestion":"...","ruleRef":"..."}]`,
  UNIT_TEST: `{"files":[{"path":"index.test.ts","content":"import ..."}]}`,
};

export function buildSystemPrompt(type: TaskType): string {
  if (type === 'UNIT_TEST') return UNIT_TEST_SYSTEM;
  if (type === 'BUG_SCAN') return BUG_SCAN_SYSTEM;
  return REVIEW_SYSTEM;
}

export interface PromptInput {
  type: TaskType;
  language: Language;
  code: string;
  snippets: KnowledgeSnippet[];
  strict?: boolean;
}

export function buildPrompt(input: PromptInput): { system: string; user: string } {
  const { type, language, code, snippets, strict } = input;

  const knowledgeBlock =
    snippets.length === 0
      ? '（本次未检索到团队规范片段，只能依据通用工程标准评审，ruleRef 留空）'
      : snippets.map((s, index) => `[K${index + 1}] 来源：${s.docTitle}\n${s.content}`).join('\n\n');

  const taskLabel: Record<TaskType, string> = {
    CODE_REVIEW: '代码评审',
    UNIT_TEST: '生成单元测试',
    BUG_SCAN: '缺陷扫描',
  };

  const user = [
    `任务类型：${taskLabel[type]}`,
    `代码语言：${language}`,
    '',
    '## 团队规范片段（仅可引用这里的内容）',
    knowledgeBlock,
    '',
    '## 待处理代码',
    '```' + language,
    code,
    '```',
    '',
    '## 输出 schema',
    SCHEMA_HINT[type],
    strict ? '\n## 重要：上一次输出无法被 JSON 解析，本次只允许输出纯 JSON，禁止任何多余字符。' : '',
  ].join('\n');

  return { system: buildSystemPrompt(type), user };
}
