export type TaskType = 'CODE_REVIEW' | 'UNIT_TEST' | 'BUG_SCAN';
export type TaskStatus = 'PENDING' | 'RUNNING' | 'SUCCESS' | 'FAILED';
export type Language = 'js' | 'ts' | 'vue';
export type Severity = 'high' | 'medium' | 'low';

export interface ReviewIssue {
  severity: Severity;
  location: string;
  category: string;
  issue: string;
  suggestion: string;
  ruleRef: string;
}

export interface UnitTestFile {
  path: string;
  content: string;
}

export interface ParsedIssues {
  kind: 'issues';
  issues: ReviewIssue[];
  droppedCount?: number;
  density?: number;
}

export interface ParsedUnit {
  kind: 'unit';
  files: UnitTestFile[];
}

export type ParsedJson = ParsedIssues | ParsedUnit | null;

export interface TaskResult {
  id: string;
  rawOutput: string;
  parsedJson: ParsedJson;
  isStructured: boolean;
  issueCount: number;
  severityHigh: number;
  categoryStat: Record<string, number> | null;
  qualityFlag: string | null;
  createdAt: string;
}

export interface TimelineStep {
  key: string;
  label: string;
  at: string | null;
  done: boolean;
}

export interface TaskListItem {
  id: string;
  type: TaskType;
  language: Language;
  status: TaskStatus;
  retryCount: number;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  durationMs: number | null;
  errorMessage: string | null;
  issueCount: number;
  severityHigh: number;
  isStructured: boolean | null;
}

export interface TaskDetail extends TaskListItem {
  inputMode: 'paste' | 'diff';
  inputCode: string;
  docIds: string[];
  promptTokens: number | null;
  errorCode: string | null;
  result: TaskResult | null;
  timeline: TimelineStep[];
}

export interface TaskListResponse {
  list: TaskListItem[];
  total: number;
  page: number;
  size: number;
}

export interface DashboardSummary {
  range: string;
  cards: {
    taskCount: number;
    successRate: number;
    avgDurationMs: number;
    blockedIssueCount: number;
    highSeverityCount: number;
  };
  trend: Array<{ date: string; count: number }>;
  category: Array<{ name: string; value: number }>;
  language: Array<{ name: string; value: number }>;
}

export interface KnowledgeDoc {
  id: string;
  title: string;
  fileName: string;
  lang: string | null;
  chunkCount: number;
  createdAt: string;
}
