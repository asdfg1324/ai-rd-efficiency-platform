import { Language, TaskType } from '../tasks/task-state';

export interface KnowledgeSnippet {
  id: string;
  docId: string;
  docTitle: string;
  content: string;
  lang?: string | null;
  score?: number;
}

export interface AiRequest {
  type: TaskType;
  language: Language;
  code: string;
  snippets: KnowledgeSnippet[];
  system: string;
  user: string;
  timeoutMs: number;
  strict?: boolean;
}

export interface AiCompletion {
  content: string;
  tokens: number;
  model: string;
  latencyMs: number;
}

export interface AiProvider {
  readonly model: string;
  complete(request: AiRequest): Promise<AiCompletion>;
}
