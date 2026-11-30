import { http } from './http';
import type {
  DashboardSummary,
  KnowledgeDoc,
  Language,
  TaskDetail,
  TaskListResponse,
  TaskStatus,
  TaskType,
} from './types';

export interface CreateTaskPayload {
  type: TaskType;
  language: Language;
  code: string;
  inputMode: 'paste' | 'diff';
  docIds: string[];
}

export const api = {
  createTask(payload: CreateTaskPayload) {
    return http.post<{ taskId: string }>('/tasks', payload);
  },
  listTasks(params: { status?: TaskStatus; page: number; size: number }) {
    return http.get<TaskListResponse>('/tasks', { params });
  },
  getTask(id: string) {
    return http.get<TaskDetail>(`/tasks/${id}`);
  },
  retryTask(id: string) {
    return http.post<{ taskId: string }>(`/tasks/${id}/retry`);
  },
  deleteTask(id: string) {
    return http.delete<{ ok: boolean }>(`/tasks/${id}`);
  },
  getDashboard(range: string) {
    return http.get<DashboardSummary>('/dashboard/summary', { params: { range } });
  },
  listKnowledge() {
    return http.get<KnowledgeDoc[]>('/knowledge');
  },
  uploadKnowledge(file: File, meta: { title?: string; lang?: string } = {}) {
    const form = new FormData();
    form.append('file', file);
    if (meta.title) form.append('title', meta.title);
    if (meta.lang) form.append('lang', meta.lang);
    return http.post<{ docId: string; chunkCount: number }>('/knowledge/upload', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    });
  },
  deleteKnowledge(id: string) {
    return http.delete<{ ok: boolean }>(`/knowledge/${id}`);
  },
};
