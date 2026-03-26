use crate::models::Memory;
use crate::DbState;
use uuid::Uuid;

#[tauri::command]
pub fn list_memories(
    memory_type: Option<String>,
    state: tauri::State<'_, DbState>,
) -> Result<Vec<Memory>, String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;

    let (query, params): (String, Vec<Box<dyn rusqlite::types::ToSql>>) = match memory_type {
        Some(ref t) => (
            "SELECT id, type, content, source, relevance_score, access_count, created_at, last_accessed_at FROM memories WHERE type = ?1 ORDER BY relevance_score DESC".to_string(),
            vec![Box::new(t.clone()) as Box<dyn rusqlite::types::ToSql>],
        ),
        None => (
            "SELECT id, type, content, source, relevance_score, access_count, created_at, last_accessed_at FROM memories ORDER BY relevance_score DESC".to_string(),
            vec![],
        ),
    };

    let mut stmt = db.prepare(&query).map_err(|e| e.to_string())?;
    let params_refs: Vec<&dyn rusqlite::types::ToSql> = params.iter().map(|p| p.as_ref()).collect();

    let memories = stmt
        .query_map(params_refs.as_slice(), |row| {
            Ok(Memory {
                id: row.get(0)?,
                memory_type: row.get(1)?,
                content: row.get(2)?,
                source: row.get(3)?,
                relevance_score: row.get(4)?,
                access_count: row.get(5)?,
                created_at: row.get(6)?,
                last_accessed_at: row.get(7)?,
            })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    Ok(memories)
}

#[tauri::command]
pub fn create_memory(
    memory_type: String,
    content: String,
    source: Option<String>,
    state: tauri::State<'_, DbState>,
) -> Result<Memory, String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;
    let id = Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();
    let src = source.unwrap_or_default();

    db.execute(
        "INSERT INTO memories (id, type, content, source, relevance_score, access_count, created_at, last_accessed_at) VALUES (?1, ?2, ?3, ?4, 1.0, 0, ?5, ?5)",
        rusqlite::params![id, memory_type, content, src, now],
    )
    .map_err(|e| e.to_string())?;

    Ok(Memory {
        id,
        memory_type,
        content,
        source: src,
        relevance_score: 1.0,
        access_count: 0,
        created_at: now.clone(),
        last_accessed_at: now,
    })
}

#[tauri::command]
pub fn update_memory(
    id: String,
    content: Option<String>,
    memory_type: Option<String>,
    state: tauri::State<'_, DbState>,
) -> Result<Memory, String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;

    let mut mem: Memory = db
        .query_row(
            "SELECT id, type, content, source, relevance_score, access_count, created_at, last_accessed_at FROM memories WHERE id = ?1",
            rusqlite::params![id],
            |row| {
                Ok(Memory {
                    id: row.get(0)?,
                    memory_type: row.get(1)?,
                    content: row.get(2)?,
                    source: row.get(3)?,
                    relevance_score: row.get(4)?,
                    access_count: row.get(5)?,
                    created_at: row.get(6)?,
                    last_accessed_at: row.get(7)?,
                })
            },
        )
        .map_err(|e| e.to_string())?;

    if let Some(c) = content {
        mem.content = c;
    }
    if let Some(t) = memory_type {
        mem.memory_type = t;
    }

    let now = chrono::Utc::now().to_rfc3339();
    db.execute(
        "UPDATE memories SET content = ?1, type = ?2, last_accessed_at = ?3 WHERE id = ?4",
        rusqlite::params![mem.content, mem.memory_type, now, mem.id],
    )
    .map_err(|e| e.to_string())?;

    mem.last_accessed_at = now;
    Ok(mem)
}

#[tauri::command]
pub fn delete_memory(id: String, state: tauri::State<'_, DbState>) -> Result<bool, String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;
    let affected = db
        .execute("DELETE FROM memories WHERE id = ?1", rusqlite::params![id])
        .map_err(|e| e.to_string())?;
    Ok(affected > 0)
}
