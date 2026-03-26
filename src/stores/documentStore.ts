import { create } from "zustand";
import type { Document } from "../types";
import * as api from "../api/commands";

interface DocumentState {
  documents: Document[];
  loading: boolean;
  importing: boolean;
  error: string | null;
  fetchByKb: (kbId: string) => Promise<void>;
  importFiles: (kbId: string, filePaths: string[]) => Promise<Document[]>;
  remove: (docId: string) => Promise<void>;
  clear: () => void;
}

export const useDocumentStore = create<DocumentState>((set) => ({
  documents: [],
  loading: false,
  importing: false,
  error: null,

  fetchByKb: async (kbId) => {
    set({ loading: true, error: null });
    try {
      const docs = await api.listDocuments(kbId);
      set({ documents: docs, loading: false });
    } catch (e) {
      set({ error: String(e), loading: false });
    }
  },

  importFiles: async (kbId, filePaths) => {
    set({ importing: true, error: null });
    try {
      const newDocs = await api.importDocuments(kbId, filePaths);
      set((state) => ({
        documents: [...newDocs, ...state.documents],
        importing: false,
      }));
      return newDocs;
    } catch (e) {
      set({ error: String(e), importing: false });
      throw e;
    }
  },

  remove: async (docId) => {
    await api.deleteDocument(docId);
    set((state) => ({
      documents: state.documents.filter((d) => d.id !== docId),
    }));
  },

  clear: () => set({ documents: [], loading: false, error: null }),
}));
