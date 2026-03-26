import { create } from "zustand";
import type { SkillFsInfo } from "../types";
import * as api from "../api/commands";

interface SkillFsState {
  skills: SkillFsInfo[];
  loading: boolean;
  fetchAll: () => Promise<void>;
  importFromUrl: (url: string) => Promise<SkillFsInfo>;
  uploadFolder: (path: string) => Promise<SkillFsInfo>;
  toggle: (name: string, enabled: boolean) => Promise<void>;
  remove: (name: string) => Promise<void>;
}

export const useSkillFsStore = create<SkillFsState>((set) => ({
  skills: [],
  loading: false,

  fetchAll: async () => {
    set({ loading: true });
    try {
      const skills = await api.listSkillsFs();
      set({ skills, loading: false });
    } catch (e) {
      set({ skills: [], loading: false });
    }
  },

  importFromUrl: async (url: string) => {
    const skill = await api.importSkillFromUrl(url);
    set((s) => ({ skills: [...s.skills, skill] }));
    return skill;
  },

  uploadFolder: async (path: string) => {
    const skill = await api.uploadSkillFolder(path);
    set((s) => ({ skills: [...s.skills, skill] }));
    return skill;
  },

  toggle: async (name: string, enabled: boolean) => {
    await api.toggleSkillFs(name, enabled);
    set((s) => ({
      skills: s.skills.map((sk) =>
        sk.name === name ? { ...sk, enabled } : sk
      ),
    }));
  },

  remove: async (name: string) => {
    await api.deleteSkillFs(name);
    set((s) => ({ skills: s.skills.filter((sk) => sk.name !== name) }));
  },
}));
