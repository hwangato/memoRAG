use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct KnowledgeBase {
    pub id: String,
    pub name: String,
    pub description: String,
    pub icon: String,
    pub color: String,
    pub chunk_size: i32,
    pub chunk_overlap: i32,
    pub document_count: i32,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Document {
    pub id: String,
    pub knowledge_base_id: String,
    pub file_name: String,
    pub file_type: String,
    pub file_path: String,
    pub content: String,
    pub status: String,
    pub chunk_count: i32,
    pub file_size: i64,
    pub created_at: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Chunk {
    pub id: String,
    pub document_id: String,
    pub knowledge_base_id: String,
    pub content: String,
    pub page_number: Option<i32>,
    pub heading: Option<String>,
    pub position: i32,
    pub created_at: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Conversation {
    pub id: String,
    pub title: String,
    pub kb_ids: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Message {
    pub id: String,
    pub conversation_id: String,
    pub role: String,
    pub content: String,
    pub citations: String,
    pub created_at: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Memory {
    pub id: String,
    pub memory_type: String,
    pub content: String,
    pub source: String,
    pub relevance_score: f64,
    pub access_count: i32,
    pub created_at: String,
    pub last_accessed_at: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Skill {
    pub id: String,
    pub name: String,
    pub description: String,
    pub icon: String,
    pub system_prompt: String,
    pub user_prompt_template: String,
    pub parameters: String,
    pub is_builtin: bool,
    pub is_enabled: bool,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct HealthStatus {
    pub version: String,
    pub db_connected: bool,
    pub mlx_connected: bool,
}
