export interface KnowledgeBase {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  chunk_size: number;
  chunk_overlap: number;
  document_count: number;
  created_at: string;
  updated_at: string;
}

export interface Document {
  id: string;
  knowledge_base_id: string;
  file_name: string;
  file_type: string;
  file_path: string;
  content: string;
  status: "pending" | "processing" | "completed" | "failed";
  chunk_count: number;
  file_size: number;
  created_at: string;
}

export interface Chunk {
  id: string;
  document_id: string;
  knowledge_base_id: string;
  content: string;
  page_number?: number;
  heading?: string;
  position: number;
  created_at: string;
}

export interface Conversation {
  id: string;
  title: string;
  kb_ids: string;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  citations: string;
  created_at: string;
}

export interface Citation {
  chunk_id: string;
  document_name: string;
  content_preview: string;
  score: number;
}

export interface Memory {
  id: string;
  memory_type: "preference" | "fact" | "instruction";
  content: string;
  source: string;
  relevance_score: number;
  access_count: number;
  created_at: string;
  last_accessed_at: string;
}

export interface Skill {
  id: string;
  name: string;
  description: string;
  icon: string;
  system_prompt: string;
  user_prompt_template: string;
  parameters: string;
  is_builtin: boolean;
  is_enabled: boolean;
}

export interface HealthStatus {
  version: string;
  db_connected: boolean;
  mlx_connected: boolean;
}

export interface AppConfig {
  mlx_base_url: string;
  mlx_api_key: string;
  chat_model: string;
  embedding_model: string;
  ocr_model: string;
  top_k: number;
  similarity_threshold: number;
  max_context_tokens: number;
}

export interface StreamChunk {
  content: string;
  conversation_id: string;
}

export interface StreamDone {
  message_id: string;
  conversation_id: string;
  full_content: string;
  citations: Citation[];
}

// MCP
export interface McpServerConfig {
  name: string;
  type: "stdio" | "sse";
  command?: string;
  args?: string[];
  url?: string;
  env?: Record<string, string>;
  isActive: boolean;
  provider?: string;
  reference?: string;
}

export interface McpConfig {
  mcpServers: Record<string, McpServerConfig>;
}

// Filesystem Skills
export interface SkillFsInfo {
  name: string;
  display_name: string;
  description: string;
  icon: string;
  version: string;
  author: string;
  runtime: string;
  path: string;
  enabled: boolean;
  categories: string[];
  keywords: string[];
}
