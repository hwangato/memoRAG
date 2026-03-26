use crate::config::AppConfig;
use crate::mlx_client::{self, ChatMessage, MlxClient};
use crate::models::{Conversation, Message};
use crate::search;
use crate::{AppDataDir, DbState};
use serde::Serialize;
use tauri::Emitter;
use uuid::Uuid;

#[derive(Clone, Serialize)]
struct StreamChunk {
    content: String,
    conversation_id: String,
}

#[derive(Clone, Serialize)]
struct StreamDone {
    message_id: String,
    conversation_id: String,
    full_content: String,
    citations: Vec<Citation>,
}

#[derive(Clone, Serialize, Debug)]
pub struct Citation {
    pub chunk_id: String,
    pub document_name: String,
    pub content_preview: String,
    pub score: f32,
}

#[tauri::command]
pub fn create_conversation(
    title: String,
    kb_ids: Vec<String>,
    state: tauri::State<'_, DbState>,
) -> Result<Conversation, String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;
    let id = Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();
    let kb_ids_json = serde_json::to_string(&kb_ids).unwrap_or_else(|_| "[]".to_string());

    db.execute(
        "INSERT INTO conversations (id, title, kb_ids, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)",
        rusqlite::params![id, title, kb_ids_json, now, now],
    )
    .map_err(|e| e.to_string())?;

    Ok(Conversation {
        id,
        title,
        kb_ids: kb_ids_json,
        created_at: now.clone(),
        updated_at: now,
    })
}

#[tauri::command]
pub fn list_conversations(
    state: tauri::State<'_, DbState>,
) -> Result<Vec<Conversation>, String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;
    let mut stmt = db
        .prepare("SELECT id, title, kb_ids, created_at, updated_at FROM conversations ORDER BY updated_at DESC")
        .map_err(|e| e.to_string())?;

    let convs = stmt
        .query_map([], |row| {
            Ok(Conversation {
                id: row.get(0)?,
                title: row.get(1)?,
                kb_ids: row.get(2)?,
                created_at: row.get(3)?,
                updated_at: row.get(4)?,
            })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    Ok(convs)
}

#[tauri::command]
pub fn get_conversation_messages(
    conv_id: String,
    state: tauri::State<'_, DbState>,
) -> Result<Vec<Message>, String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;
    let mut stmt = db
        .prepare("SELECT id, conversation_id, role, content, citations, created_at FROM messages WHERE conversation_id = ?1 ORDER BY created_at ASC")
        .map_err(|e| e.to_string())?;

    let msgs = stmt
        .query_map(rusqlite::params![conv_id], |row| {
            Ok(Message {
                id: row.get(0)?,
                conversation_id: row.get(1)?,
                role: row.get(2)?,
                content: row.get(3)?,
                citations: row.get(4)?,
                created_at: row.get(5)?,
            })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    Ok(msgs)
}

#[tauri::command]
pub fn delete_conversation(
    conv_id: String,
    state: tauri::State<'_, DbState>,
) -> Result<bool, String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;
    let affected = db
        .execute(
            "DELETE FROM conversations WHERE id = ?1",
            rusqlite::params![conv_id],
        )
        .map_err(|e| e.to_string())?;
    Ok(affected > 0)
}

#[tauri::command]
pub async fn send_message(
    conv_id: String,
    content: String,
    kb_ids: Vec<String>,
    web_search_enabled: bool,
    app: tauri::AppHandle,
    state: tauri::State<'_, DbState>,
    app_data: tauri::State<'_, AppDataDir>,
) -> Result<(), String> {
    let config = AppConfig::load(&app_data.0);
    let client = MlxClient::new(&config.mlx_base_url, &config.mlx_api_key);
    let now = chrono::Utc::now().to_rfc3339();

    // Save user message
    let user_msg_id = Uuid::new_v4().to_string();
    {
        let db = state.0.lock().map_err(|e| e.to_string())?;
        db.execute(
            "INSERT INTO messages (id, conversation_id, role, content, citations, created_at) VALUES (?1, ?2, 'user', ?3, '[]', ?4)",
            rusqlite::params![user_msg_id, conv_id, content, now],
        ).map_err(|e| e.to_string())?;

        db.execute(
            "UPDATE conversations SET updated_at = ?1 WHERE id = ?2",
            rusqlite::params![now, conv_id],
        ).map_err(|e| e.to_string())?;
    }

    // RAG: retrieve relevant chunks
    let mut citations = Vec::new();
    let mut context_text = String::new();

    if !kb_ids.is_empty() {
        // Get query embedding
        match client.embed(&config.embedding_model, vec![content.clone()]).await {
            Ok(embeddings) if !embeddings.is_empty() => {
                let query_vec = &embeddings[0];

                // Search chunks
                let db = state.0.lock().map_err(|e| e.to_string())?;
                let placeholders: Vec<String> = kb_ids.iter().enumerate().map(|(i, _)| format!("?{}", i + 1)).collect();
                let query = format!(
                    "SELECT c.id, c.content, c.embedding, c.document_id, d.file_name FROM chunks c JOIN documents d ON c.document_id = d.id WHERE c.knowledge_base_id IN ({}) AND c.embedding IS NOT NULL",
                    placeholders.join(",")
                );

                let mut stmt = db.prepare(&query).map_err(|e| e.to_string())?;
                let params: Vec<&dyn rusqlite::types::ToSql> = kb_ids.iter().map(|s| s as &dyn rusqlite::types::ToSql).collect();

                let mut scored_chunks: Vec<(f32, String, String, String, String)> = Vec::new();
                let rows = stmt.query_map(params.as_slice(), |row| {
                    let chunk_id: String = row.get(0)?;
                    let chunk_content: String = row.get(1)?;
                    let embedding_bytes: Vec<u8> = row.get(2)?;
                    let doc_id: String = row.get(3)?;
                    let file_name: String = row.get(4)?;
                    Ok((chunk_id, chunk_content, embedding_bytes, doc_id, file_name))
                }).map_err(|e| e.to_string())?;

                for row in rows {
                    if let Ok((chunk_id, chunk_content, embedding_bytes, _doc_id, file_name)) = row {
                        let chunk_vec = mlx_client::bytes_to_vec(&embedding_bytes);
                        let score = mlx_client::cosine_similarity(query_vec, &chunk_vec);
                        if score >= config.similarity_threshold {
                            scored_chunks.push((score, chunk_id, chunk_content, file_name, String::new()));
                        }
                    }
                }

                scored_chunks.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap_or(std::cmp::Ordering::Equal));
                scored_chunks.truncate(config.top_k);

                for (score, chunk_id, chunk_content, file_name, _) in &scored_chunks {
                    citations.push(Citation {
                        chunk_id: chunk_id.clone(),
                        document_name: file_name.clone(),
                        content_preview: chunk_content.chars().take(200).collect(),
                        score: *score,
                    });
                    context_text.push_str(&format!("---\n来源: {}\n{}\n\n", file_name, chunk_content));
                }
            }
            Err(e) => {
                eprintln!("Embedding error: {}", e);
            }
            _ => {}
        }
    }

    // Web search
    let mut search_context = String::new();
    if web_search_enabled {
        match search::web_search(&content, 3).await {
            Ok(results) if !results.is_empty() => {
                search_context.push_str("\n\n### 网络搜索结果:\n");
                for r in &results {
                    search_context.push_str(&format!("- [{}]({}): {}\n", r.title, r.url, r.snippet));
                }
            }
            _ => {}
        }
    }

    // Load memories
    let mut memory_context = String::new();
    {
        let db = state.0.lock().map_err(|e| e.to_string())?;
        let mut stmt = db
            .prepare("SELECT content, type FROM memories ORDER BY relevance_score DESC, access_count DESC LIMIT 10")
            .map_err(|e| e.to_string())?;
        let memories: Vec<(String, String)> = stmt
            .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))
            .map_err(|e| e.to_string())?
            .filter_map(|r| r.ok())
            .collect();

        if !memories.is_empty() {
            memory_context.push_str("\n\n### 用户记忆:\n");
            for (content, mem_type) in &memories {
                memory_context.push_str(&format!("- [{}] {}\n", mem_type, content));
            }
        }
    }

    // Build messages
    let mut messages = Vec::new();

    // System prompt
    let mut system_content = "你是 memoRAG，一个智能知识库助手。基于提供的上下文信息准确回答用户的问题。如果上下文中没有相关信息，请坦诚告知。回答时请引用信息来源。".to_string();

    if !context_text.is_empty() {
        system_content.push_str(&format!("\n\n### 知识库上下文:\n{}", context_text));
    }
    if !search_context.is_empty() {
        system_content.push_str(&search_context);
    }
    if !memory_context.is_empty() {
        system_content.push_str(&memory_context);
    }

    messages.push(ChatMessage {
        role: "system".to_string(),
        content: serde_json::Value::String(system_content),
    });

    // Load conversation history (last 20 messages)
    {
        let db = state.0.lock().map_err(|e| e.to_string())?;
        let mut stmt = db
            .prepare("SELECT role, content FROM messages WHERE conversation_id = ?1 ORDER BY created_at ASC LIMIT 20")
            .map_err(|e| e.to_string())?;

        let history: Vec<(String, String)> = stmt
            .query_map(rusqlite::params![conv_id], |row| {
                Ok((row.get(0)?, row.get(1)?))
            })
            .map_err(|e| e.to_string())?
            .filter_map(|r| r.ok())
            .collect();

        for (role, msg_content) in history {
            messages.push(ChatMessage {
                role,
                content: serde_json::Value::String(msg_content),
            });
        }
    }

    // Stream response
    let conv_id_clone = conv_id.clone();
    let app_clone = app.clone();

    let full_content = client
        .chat_stream(
            &config.chat_model,
            messages,
            Some(0.7),
            Some(4096),
            |chunk| {
                let _ = app_clone.emit(
                    "chat-stream-chunk",
                    StreamChunk {
                        content: chunk.to_string(),
                        conversation_id: conv_id_clone.clone(),
                    },
                );
            },
        )
        .await?;

    // Save assistant message
    let msg_id = Uuid::new_v4().to_string();
    let citations_json = serde_json::to_string(&citations).unwrap_or_else(|_| "[]".to_string());
    let now2 = chrono::Utc::now().to_rfc3339();
    {
        let db = state.0.lock().map_err(|e| e.to_string())?;
        db.execute(
            "INSERT INTO messages (id, conversation_id, role, content, citations, created_at) VALUES (?1, ?2, 'assistant', ?3, ?4, ?5)",
            rusqlite::params![msg_id, conv_id, full_content, citations_json, now2],
        ).map_err(|e| e.to_string())?;
    }

    // Emit done
    let _ = app.emit(
        "chat-stream-done",
        StreamDone {
            message_id: msg_id,
            conversation_id: conv_id,
            full_content,
            citations,
        },
    );

    Ok(())
}
