use crate::chunker;
use crate::config::AppConfig;
use crate::mlx_client::{self, MlxClient};
use crate::models::Document;
use crate::parser;
use crate::{AppDataDir, DbState};
use serde::Serialize;
use std::fs;
use std::path::PathBuf;
use tauri::Emitter;
use uuid::Uuid;

#[derive(Clone, Serialize)]
struct ProcessingProgress {
    doc_id: String,
    status: String,
    message: String,
}

#[tauri::command]
pub async fn import_documents(
    kb_id: String,
    file_paths: Vec<String>,
    app: tauri::AppHandle,
    state: tauri::State<'_, DbState>,
    app_data: tauri::State<'_, AppDataDir>,
) -> Result<Vec<Document>, String> {
    let config = AppConfig::load(&app_data.0);

    // Ensure the KB exists and get chunk config
    let (chunk_size, chunk_overlap) = {
        let db = state.0.lock().map_err(|e| e.to_string())?;
        db.query_row(
            "SELECT chunk_size, chunk_overlap FROM knowledge_bases WHERE id = ?1",
            rusqlite::params![kb_id],
            |row| Ok((row.get::<_, i32>(0)?, row.get::<_, i32>(1)?)),
        )
        .map_err(|e| format!("Knowledge base not found: {}", e))?
    };

    // Create storage directory
    let kb_dir = app_data.0.join("files").join(&kb_id);
    fs::create_dir_all(&kb_dir).map_err(|e| format!("Failed to create directory: {}", e))?;

    let mut documents = Vec::new();

    for file_path_str in &file_paths {
        let source_path = PathBuf::from(file_path_str);
        if !source_path.exists() {
            continue;
        }

        let file_name = source_path
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("unknown")
            .to_string();

        let file_type = parser::detect_file_type(&source_path);
        if file_type == "unknown" {
            continue;
        }

        let file_size = fs::metadata(&source_path)
            .map(|m| m.len() as i64)
            .unwrap_or(0);

        let doc_id = Uuid::new_v4().to_string();
        let now = chrono::Utc::now().to_rfc3339();

        // Copy file to app storage
        let ext = source_path
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("bin");
        let stored_name = format!("{}.{}", doc_id, ext);
        let stored_path = kb_dir.join(&stored_name);
        fs::copy(&source_path, &stored_path)
            .map_err(|e| format!("Failed to copy file: {}", e))?;

        // Parse file content
        let _ = app.emit("doc-processing", ProcessingProgress {
            doc_id: doc_id.clone(),
            status: "parsing".to_string(),
            message: format!("正在解析 {}", file_name),
        });

        let (content, status) = match parser::parse_file(&source_path) {
            Ok(text) => (text, "completed".to_string()),
            Err(e) => {
                eprintln!("Parse error for {}: {}", file_name, e);
                (String::new(), "failed".to_string())
            }
        };

        let stored_path_str = stored_path.to_string_lossy().to_string();

        // Chunk the content
        let chunks = if status == "completed" && !content.is_empty() {
            chunker::chunk_text(&content, chunk_size as usize, chunk_overlap as usize)
        } else {
            vec![]
        };

        let chunk_count = chunks.len() as i32;

        // Save document
        {
            let db = state.0.lock().map_err(|e| e.to_string())?;
            db.execute(
                "INSERT INTO documents (id, knowledge_base_id, file_name, file_type, file_path, content, status, chunk_count, file_size, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
                rusqlite::params![doc_id, kb_id, file_name, file_type, stored_path_str, content, status, chunk_count, file_size, now],
            ).map_err(|e| e.to_string())?;
        }

        // Save chunks
        if !chunks.is_empty() {
            let _ = app.emit("doc-processing", ProcessingProgress {
                doc_id: doc_id.clone(),
                status: "chunking".to_string(),
                message: format!("已分块 {} 段", chunks.len()),
            });

            let db = state.0.lock().map_err(|e| e.to_string())?;
            for (i, chunk_content) in chunks.iter().enumerate() {
                let chunk_id = Uuid::new_v4().to_string();
                db.execute(
                    "INSERT INTO chunks (id, document_id, knowledge_base_id, content, position, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                    rusqlite::params![chunk_id, doc_id, kb_id, chunk_content, i as i32, now],
                ).map_err(|e| e.to_string())?;
            }
        }

        // Generate embeddings for chunks (async, best effort)
        if !chunks.is_empty() {
            let _ = app.emit("doc-processing", ProcessingProgress {
                doc_id: doc_id.clone(),
                status: "embedding".to_string(),
                message: "正在生成向量...".to_string(),
            });

            let client = MlxClient::new(&config.mlx_base_url, &config.mlx_api_key);
            // Process in batches of 32
            let batch_size = 32;
            for batch_start in (0..chunks.len()).step_by(batch_size) {
                let batch_end = (batch_start + batch_size).min(chunks.len());
                let batch: Vec<String> = chunks[batch_start..batch_end].to_vec();

                match client.embed(&config.embedding_model, batch).await {
                    Ok(embeddings) => {
                        let db = state.0.lock().map_err(|e| e.to_string())?;
                        let mut stmt = db
                            .prepare("SELECT id FROM chunks WHERE document_id = ?1 AND position >= ?2 AND position < ?3 ORDER BY position ASC")
                            .map_err(|e| e.to_string())?;
                        let chunk_ids: Vec<String> = stmt
                            .query_map(
                                rusqlite::params![doc_id, batch_start as i32, batch_end as i32],
                                |row| row.get(0),
                            )
                            .map_err(|e| e.to_string())?
                            .filter_map(|r| r.ok())
                            .collect();

                        for (idx, embedding) in embeddings.iter().enumerate() {
                            if idx < chunk_ids.len() {
                                let bytes = mlx_client::vec_to_bytes(embedding);
                                db.execute(
                                    "UPDATE chunks SET embedding = ?1 WHERE id = ?2",
                                    rusqlite::params![bytes, chunk_ids[idx]],
                                )
                                .map_err(|e| e.to_string())?;
                            }
                        }
                    }
                    Err(e) => {
                        eprintln!("Embedding error for {}: {}", file_name, e);
                    }
                }
            }
        }

        // Update KB document count
        {
            let db = state.0.lock().map_err(|e| e.to_string())?;
            db.execute(
                "UPDATE knowledge_bases SET document_count = (SELECT COUNT(*) FROM documents WHERE knowledge_base_id = ?1), updated_at = ?2 WHERE id = ?1",
                rusqlite::params![kb_id, now],
            ).map_err(|e| e.to_string())?;
        }

        documents.push(Document {
            id: doc_id,
            knowledge_base_id: kb_id.clone(),
            file_name,
            file_type,
            file_path: stored_path_str,
            content,
            status,
            chunk_count,
            file_size,
            created_at: now,
        });
    }

    Ok(documents)
}

#[tauri::command]
pub fn list_documents(
    kb_id: String,
    state: tauri::State<'_, DbState>,
) -> Result<Vec<Document>, String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;
    let mut stmt = db
        .prepare(
            "SELECT id, knowledge_base_id, file_name, file_type, file_path, '', status, chunk_count, file_size, created_at FROM documents WHERE knowledge_base_id = ?1 ORDER BY created_at DESC",
        )
        .map_err(|e| e.to_string())?;

    let docs = stmt
        .query_map(rusqlite::params![kb_id], |row| {
            Ok(Document {
                id: row.get(0)?,
                knowledge_base_id: row.get(1)?,
                file_name: row.get(2)?,
                file_type: row.get(3)?,
                file_path: row.get(4)?,
                content: row.get(5)?,
                status: row.get(6)?,
                chunk_count: row.get(7)?,
                file_size: row.get(8)?,
                created_at: row.get(9)?,
            })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    Ok(docs)
}

#[tauri::command]
pub fn get_document(doc_id: String, state: tauri::State<'_, DbState>) -> Result<Document, String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;
    db.query_row(
        "SELECT id, knowledge_base_id, file_name, file_type, file_path, content, status, chunk_count, file_size, created_at FROM documents WHERE id = ?1",
        rusqlite::params![doc_id],
        |row| {
            Ok(Document {
                id: row.get(0)?,
                knowledge_base_id: row.get(1)?,
                file_name: row.get(2)?,
                file_type: row.get(3)?,
                file_path: row.get(4)?,
                content: row.get(5)?,
                status: row.get(6)?,
                chunk_count: row.get(7)?,
                file_size: row.get(8)?,
                created_at: row.get(9)?,
            })
        },
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_document(doc_id: String, state: tauri::State<'_, DbState>) -> Result<bool, String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;

    let result: Result<(String, String), _> = db.query_row(
        "SELECT knowledge_base_id, file_path FROM documents WHERE id = ?1",
        rusqlite::params![doc_id],
        |row| Ok((row.get(0)?, row.get(1)?)),
    );

    if let Ok((kb_id, file_path)) = result {
        let _ = fs::remove_file(&file_path);
        db.execute("DELETE FROM documents WHERE id = ?1", rusqlite::params![doc_id])
            .map_err(|e| e.to_string())?;

        let now = chrono::Utc::now().to_rfc3339();
        db.execute(
            "UPDATE knowledge_bases SET document_count = (SELECT COUNT(*) FROM documents WHERE knowledge_base_id = ?1), updated_at = ?2 WHERE id = ?1",
            rusqlite::params![kb_id, now],
        ).map_err(|e| e.to_string())?;

        Ok(true)
    } else {
        Ok(false)
    }
}
