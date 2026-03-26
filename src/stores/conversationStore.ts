import { create } from "zustand";
import type { Conversation, Message, Citation } from "../types";
import * as api from "../api/commands";

interface ConversationState {
  conversations: Conversation[];
  currentConversation: Conversation | null;
  messages: Message[];
  streaming: boolean;
  streamingContent: string;
  streamingCitations: Citation[];
  loading: boolean;
  fetchAll: () => Promise<void>;
  create: (title: string, kbIds: string[]) => Promise<Conversation>;
  select: (conv: Conversation | null) => Promise<void>;
  remove: (id: string) => Promise<void>;
  sendMessage: (
    content: string,
    kbIds: string[],
    webSearch: boolean
  ) => Promise<void>;
  appendStreamChunk: (content: string) => void;
  finishStream: (
    messageId: string,
    fullContent: string,
    citations: Citation[]
  ) => void;
  setStreaming: (s: boolean) => void;
}

export const useConversationStore = create<ConversationState>((set, get) => ({
  conversations: [],
  currentConversation: null,
  messages: [],
  streaming: false,
  streamingContent: "",
  streamingCitations: [],
  loading: false,

  fetchAll: async () => {
    const convs = await api.listConversations();
    set({ conversations: convs });
  },

  create: async (title, kbIds) => {
    const conv = await api.createConversation(title, kbIds);
    set((s) => ({
      conversations: [conv, ...s.conversations],
      currentConversation: conv,
      messages: [],
    }));
    return conv;
  },

  select: async (conv) => {
    if (!conv) {
      set({ currentConversation: null, messages: [] });
      return;
    }
    set({ currentConversation: conv, loading: true });
    const msgs = await api.getConversationMessages(conv.id);
    set({ messages: msgs, loading: false });
  },

  remove: async (id) => {
    await api.deleteConversation(id);
    const state = get();
    set({
      conversations: state.conversations.filter((c) => c.id !== id),
      currentConversation:
        state.currentConversation?.id === id
          ? null
          : state.currentConversation,
      messages:
        state.currentConversation?.id === id ? [] : state.messages,
    });
  },

  sendMessage: async (content, kbIds, webSearch) => {
    let conv = get().currentConversation;
    if (!conv) {
      // Auto-create conversation
      const title =
        content.length > 30 ? content.slice(0, 30) + "..." : content;
      conv = await get().create(title, kbIds);
    }

    // Add user message locally
    const userMsg: Message = {
      id: "temp-" + Date.now(),
      conversation_id: conv.id,
      role: "user",
      content,
      citations: "[]",
      created_at: new Date().toISOString(),
    };

    set((s) => ({
      messages: [...s.messages, userMsg],
      streaming: true,
      streamingContent: "",
      streamingCitations: [],
    }));

    try {
      await api.sendMessage(conv.id, content, kbIds, webSearch);
    } catch (e) {
      set({ streaming: false });
      throw e;
    }
  },

  appendStreamChunk: (content) => {
    set((s) => ({
      streamingContent: s.streamingContent + content,
    }));
  },

  finishStream: (messageId, fullContent, citations) => {
    const conv = get().currentConversation;
    const assistantMsg: Message = {
      id: messageId,
      conversation_id: conv?.id || "",
      role: "assistant",
      content: fullContent,
      citations: JSON.stringify(citations),
      created_at: new Date().toISOString(),
    };

    set((s) => ({
      messages: [...s.messages, assistantMsg],
      streaming: false,
      streamingContent: "",
      streamingCitations: citations,
    }));
  },

  setStreaming: (s) => set({ streaming: s }),
}));
