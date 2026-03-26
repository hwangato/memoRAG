import { create } from "zustand";
import type { KnowledgeBase } from "../types";
import * as api from "../api/commands";

interface KnowledgeBaseState {
  knowledgeBases: KnowledgeBase[];
  loading: boolean;
  error: string | null;
  fetchAll: () => Promise<void>;
  create: (name: string, description: string) => Promise<KnowledgeBase>;
  update: (
    id: string,
    updates: { name?: string; description?: string }
  ) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

export const useKnowledgeBaseStore = create<KnowledgeBaseState>((set) => ({
  knowledgeBases: [],
  loading: false,
  error: null,

  fetchAll: async () => {
    set({ loading: true, error: null });
    try {
      const kbs = await api.listKnowledgeBases();
      set({ knowledgeBases: kbs, loading: false });
    } catch (e) {
      set({ error: String(e), loading: false });
    }
  },

  create: async (name, description) => {
    const kb = await api.createKnowledgeBase(name, description);
    set((state) => ({
      knowledgeBases: [kb, ...state.knowledgeBases],
    }));
    return kb;
  },

  update: async (id, updates) => {
    const kb = await api.updateKnowledgeBase(id, updates);
    set((state) => ({
      knowledgeBases: state.knowledgeBases.map((k) => (k.id === id ? kb : k)),
    }));
  },

  remove: async (id) => {
    await api.deleteKnowledgeBase(id);
    set((state) => ({
      knowledgeBases: state.knowledgeBases.filter((k) => k.id !== id),
    }));
  },
}));
