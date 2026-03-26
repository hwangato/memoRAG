import { create } from "zustand";

type View = "chat" | "knowledge-bases" | "skills" | "memory" | "mcp" | "settings";

interface AppState {
  activeView: View;
  sidebarCollapsed: boolean;
  darkMode: boolean;
  setActiveView: (view: View) => void;
  toggleSidebar: () => void;
  toggleDarkMode: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  activeView: "chat",
  sidebarCollapsed: false,
  darkMode: window.matchMedia("(prefers-color-scheme: dark)").matches,
  setActiveView: (view) => set({ activeView: view }),
  toggleSidebar: () =>
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  toggleDarkMode: () =>
    set((state) => {
      const next = !state.darkMode;
      document.documentElement.classList.toggle("dark", next);
      return { darkMode: next };
    }),
}));
