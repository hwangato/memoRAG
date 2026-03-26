import { invoke } from "@tauri-apps/api/core";
import type {
  KnowledgeBase,
  Document,
  Conversation,
  Message,
  Memory,
  Skill,
  HealthStatus,
  AppConfig,
  SkillFsInfo,
} from "../types";

// Health & Config
export async function checkHealth(): Promise<HealthStatus> {
  return invoke("check_health");
}

export async function getConfig(): Promise<AppConfig> {
  return invoke("get_config");
}

export async function saveConfig(config: AppConfig): Promise<void> {
  return invoke("save_config", { config });
}

// Knowledge Base
export async function createKnowledgeBase(
  name: string,
  description: string
): Promise<KnowledgeBase> {
  return invoke("create_knowledge_base", { name, description });
}

export async function listKnowledgeBases(): Promise<KnowledgeBase[]> {
  return invoke("list_knowledge_bases");
}

export async function updateKnowledgeBase(
  id: string,
  updates: {
    name?: string;
    description?: string;
    chunk_size?: number;
    chunk_overlap?: number;
  }
): Promise<KnowledgeBase> {
  return invoke("update_knowledge_base", { id, ...updates });
}

export async function deleteKnowledgeBase(id: string): Promise<boolean> {
  return invoke("delete_knowledge_base", { id });
}

// Documents
export async function importDocuments(
  kbId: string,
  filePaths: string[]
): Promise<Document[]> {
  return invoke("import_documents", { kbId, filePaths });
}

export async function listDocuments(kbId: string): Promise<Document[]> {
  return invoke("list_documents", { kbId });
}

export async function getDocument(docId: string): Promise<Document> {
  return invoke("get_document", { docId });
}

export async function deleteDocument(docId: string): Promise<boolean> {
  return invoke("delete_document", { docId });
}

// Conversations
export async function createConversation(
  title: string,
  kbIds: string[]
): Promise<Conversation> {
  return invoke("create_conversation", { title, kbIds });
}

export async function listConversations(): Promise<Conversation[]> {
  return invoke("list_conversations");
}

export async function getConversationMessages(
  convId: string
): Promise<Message[]> {
  return invoke("get_conversation_messages", { convId });
}

export async function deleteConversation(convId: string): Promise<boolean> {
  return invoke("delete_conversation", { convId });
}

export async function sendMessage(
  convId: string,
  content: string,
  kbIds: string[],
  webSearchEnabled: boolean
): Promise<void> {
  return invoke("send_message", { convId, content, kbIds, webSearchEnabled });
}

// Memory
export async function listMemories(
  memoryType?: string
): Promise<Memory[]> {
  return invoke("list_memories", { memoryType: memoryType ?? null });
}

export async function createMemory(
  memoryType: string,
  content: string,
  source?: string
): Promise<Memory> {
  return invoke("create_memory", { memoryType, content, source: source ?? null });
}

export async function updateMemory(
  id: string,
  content?: string,
  memoryType?: string
): Promise<Memory> {
  return invoke("update_memory", {
    id,
    content: content ?? null,
    memoryType: memoryType ?? null,
  });
}

export async function deleteMemory(id: string): Promise<boolean> {
  return invoke("delete_memory", { id });
}

// Skills
export async function listSkills(): Promise<Skill[]> {
  return invoke("list_skills");
}

export async function createSkill(
  name: string,
  description: string,
  icon: string,
  systemPrompt: string,
  userPromptTemplate: string
): Promise<Skill> {
  return invoke("create_skill", {
    name,
    description,
    icon,
    systemPrompt,
    userPromptTemplate,
  });
}

export async function deleteSkill(id: string): Promise<boolean> {
  return invoke("delete_skill", { id });
}

export async function executeSkill(
  skillId: string,
  input: string
): Promise<void> {
  return invoke("execute_skill", { skillId, input });
}

// MCP
export async function loadMcpConfig(): Promise<string> {
  return invoke("load_mcp_config");
}

export async function saveMcpConfig(configJson: string): Promise<void> {
  return invoke("save_mcp_config", { configJson });
}

export async function deleteMcpServer(serverId: string): Promise<void> {
  return invoke("delete_mcp_server", { serverId });
}

export async function toggleMcpServer(serverId: string, isActive: boolean): Promise<void> {
  return invoke("toggle_mcp_server", { serverId, isActive });
}

// Skills (filesystem-based)
export async function listSkillsFs(): Promise<SkillFsInfo[]> {
  return invoke("list_skills_fs");
}

export async function importSkillFromUrl(url: string): Promise<SkillFsInfo> {
  return invoke("import_skill_from_url", { url });
}

export async function uploadSkillFolder(sourcePath: string): Promise<SkillFsInfo> {
  return invoke("upload_skill_folder", { sourcePath });
}

export async function toggleSkillFs(name: string, enabled: boolean): Promise<void> {
  return invoke("toggle_skill_fs", { name, enabled });
}

export async function deleteSkillFs(name: string): Promise<void> {
  return invoke("delete_skill_fs", { name });
}
