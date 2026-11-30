import { defineStore } from 'pinia';
import { api } from '@/api';
import type { KnowledgeDoc } from '@/api/types';

export const useKnowledgeStore = defineStore('knowledge', {
  state: () => ({
    docs: [] as KnowledgeDoc[],
    loading: false,
    loaded: false,
    error: '',
  }),
  getters: {
    options(state): Array<{ label: string; value: string }> {
      return state.docs.map((doc) => ({ label: `${doc.title}（${doc.chunkCount} 块）`, value: doc.id }));
    },
    totalChunks(state): number {
      return state.docs.reduce((sum, doc) => sum + doc.chunkCount, 0);
    },
  },
  actions: {
    async load(force = false) {
      if (this.loaded && !force) return;
      this.loading = true;
      this.error = '';
      try {
        this.docs = await api.listKnowledge();
        this.loaded = true;
      } catch (error) {
        this.error = (error as Error).message;
      } finally {
        this.loading = false;
      }
    },
    async refresh() {
      await this.load(true);
    },
    async remove(id: string) {
      await api.deleteKnowledge(id);
      await this.load(true);
    },
  },
});
