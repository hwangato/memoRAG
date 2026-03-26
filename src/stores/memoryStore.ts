import { create } from "zustand";
import type { Memory } from "../types";
import * as api from "../api/commands";

interface MemoryState {
  memories: Memory[];
  loading: boolean;
  filter: string | null;
  fetchAll: (memoryType?: string) => Promise<void>;
  create: (
    memoryType: string,
    content: string,
    source?: string
  ) => Promise<Memory>;
  update: (
    id: string,
    content?: string,
    memoryType?: string
  ) => Promise<void>;
  remove: (id: string) => Promise<void>;
  setFilter: (filter: string | null) => void;
}

export const useMemoryStore = create<MemoryState>((set, get) => ({
  memories: [],
  loading: false,
  filter: null,

  fetchAll: async (memoryType) => {
    set({ loading: true });
    const memories = await api.listMemories(memoryType || undefined);
    set({ memories, loading: false });
  },

  create: async (memoryType, content, source) => {
    const mem = await api.createMemory(memoryType, content, source);
    set((s) => ({ memories: [mem, ...s.memories] }));
    return mem;
  },

  update: async (id, content, memoryType) => {
    const mem = await api.updateMemory(id, content, memoryType);
    set((s) => ({
      memories: s.memories.map((m) => (m.id === id ? mem : m)),
    }));
  },

  remove: async (id) => {
    await api.deleteMemory(id);
    set((s) => ({
      memories: s.memories.filter((m) => m.id !== id),
    }));
  },

  setFilter: (filter) => {
    set({ filter });
    get().fetchAll(filter || undefined);
  },
}));
