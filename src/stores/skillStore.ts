import { create } from "zustand";
import type { Skill } from "../types";
import * as api from "../api/commands";

interface SkillState {
  skills: Skill[];
  loading: boolean;
  fetchAll: () => Promise<void>;
  create: (
    name: string,
    description: string,
    icon: string,
    systemPrompt: string,
    userPromptTemplate: string
  ) => Promise<Skill>;
  remove: (id: string) => Promise<void>;
  execute: (skillId: string, input: string) => Promise<void>;
}

export const useSkillStore = create<SkillState>((set) => ({
  skills: [],
  loading: false,

  fetchAll: async () => {
    set({ loading: true });
    const skills = await api.listSkills();
    set({ skills, loading: false });
  },

  create: async (name, description, icon, systemPrompt, userPromptTemplate) => {
    const skill = await api.createSkill(
      name,
      description,
      icon,
      systemPrompt,
      userPromptTemplate
    );
    set((s) => ({ skills: [...s.skills, skill] }));
    return skill;
  },

  remove: async (id) => {
    await api.deleteSkill(id);
    set((s) => ({ skills: s.skills.filter((sk) => sk.id !== id) }));
  },

  execute: async (skillId, input) => {
    await api.executeSkill(skillId, input);
  },
}));
