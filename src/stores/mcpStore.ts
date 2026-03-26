import { create } from "zustand";
import type { McpConfig } from "../types";
import * as api from "../api/commands";

interface McpState {
  configJson: string;
  config: McpConfig | null;
  loading: boolean;
  fetchConfig: () => Promise<void>;
  saveConfig: (json: string) => Promise<void>;
  toggleServer: (serverId: string, isActive: boolean) => Promise<void>;
  deleteServer: (serverId: string) => Promise<void>;
}

export const useMcpStore = create<McpState>((set, get) => ({
  configJson: '{"mcpServers":{}}',
  config: null,
  loading: false,

  fetchConfig: async () => {
    set({ loading: true });
    try {
      const json = await api.loadMcpConfig();
      const config = JSON.parse(json) as McpConfig;
      set({ configJson: json, config, loading: false });
    } catch (e) {
      set({ loading: false });
    }
  },

  saveConfig: async (json: string) => {
    await api.saveMcpConfig(json);
    const config = JSON.parse(json) as McpConfig;
    set({ configJson: json, config });
  },

  toggleServer: async (serverId: string, isActive: boolean) => {
    await api.toggleMcpServer(serverId, isActive);
    await get().fetchConfig();
  },

  deleteServer: async (serverId: string) => {
    await api.deleteMcpServer(serverId);
    await get().fetchConfig();
  },
}));
