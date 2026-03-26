use crate::models::KnowledgeBase;
use crate::DbState;
use uuid::Uuid;

#[tauri::command]
pub fn create_knowledge_base(
    name: String,
    description: String,
    state: tauri::State<'_, DbState>,
) -> Result<KnowledgeBase, String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;
    let id = Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();

    db.execute(
        "INSERT INTO knowledge_bases (id, name, description, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)",
        rusqlite::params![id, name, description, now, now],
    )
    .map_err(|e| e.to_string())?;

    let kb = KnowledgeBase {
        id,
        name,
        description,
        icon: "📚".to_string(),
        color: "#7c3aed".to_string(),
        chunk_size: 512,
        chunk_overlap: 64,
        document_count: 0,
        created_at: now.clone(),
        updated_at: now,
    };

    Ok(kb)
}

#[tauri::command]
pub fn list_knowledge_bases(
    state: tauri::State<'_, DbState>,
) -> Result<Vec<KnowledgeBase>, String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;
    let mut stmt = db
        .prepare("SELECT id, name, description, icon, color, chunk_size, chunk_overlap, document_count, created_at, updated_at FROM knowledge_bases ORDER BY updated_at DESC")
        .map_err(|e| e.to_string())?;

    let kbs = stmt
        .query_map([], |row| {
            Ok(KnowledgeBase {
                id: row.get(0)?,
                name: row.get(1)?,
                description: row.get(2)?,
                icon: row.get(3)?,
                color: row.get(4)?,
                chunk_size: row.get(5)?,
                chunk_overlap: row.get(6)?,
                document_count: row.get(7)?,
                created_at: row.get(8)?,
                updated_at: row.get(9)?,
            })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    Ok(kbs)
}

#[tauri::command]
pub fn update_knowledge_base(
    id: String,
    name: Option<String>,
    description: Option<String>,
    chunk_size: Option<i32>,
    chunk_overlap: Option<i32>,
    state: tauri::State<'_, DbState>,
) -> Result<KnowledgeBase, String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;
    let now = chrono::Utc::now().to_rfc3339();

    // Get current values
    let mut kb: KnowledgeBase = db
        .query_row(
            "SELECT id, name, description, icon, color, chunk_size, chunk_overlap, document_count, created_at, updated_at FROM knowledge_bases WHERE id = ?1",
            rusqlite::params![id],
            |row| {
                Ok(KnowledgeBase {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    description: row.get(2)?,
                    icon: row.get(3)?,
                    color: row.get(4)?,
                    chunk_size: row.get(5)?,
                    chunk_overlap: row.get(6)?,
                    document_count: row.get(7)?,
                    created_at: row.get(8)?,
                    updated_at: row.get(9)?,
                })
            },
        )
        .map_err(|e| e.to_string())?;

    if let Some(n) = name {
        kb.name = n;
    }
    if let Some(d) = description {
        kb.description = d;
    }
    if let Some(cs) = chunk_size {
        kb.chunk_size = cs;
    }
    if let Some(co) = chunk_overlap {
        kb.chunk_overlap = co;
    }
    kb.updated_at = now;

    db.execute(
        "UPDATE knowledge_bases SET name = ?1, description = ?2, chunk_size = ?3, chunk_overlap = ?4, updated_at = ?5 WHERE id = ?6",
        rusqlite::params![kb.name, kb.description, kb.chunk_size, kb.chunk_overlap, kb.updated_at, kb.id],
    )
    .map_err(|e| e.to_string())?;

    Ok(kb)
}

#[tauri::command]
pub fn delete_knowledge_base(
    id: String,
    state: tauri::State<'_, DbState>,
) -> Result<bool, String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;

    // CASCADE will handle documents, chunks
    let affected = db
        .execute(
            "DELETE FROM knowledge_bases WHERE id = ?1",
            rusqlite::params![id],
        )
        .map_err(|e| e.to_string())?;

    Ok(affected > 0)
}
