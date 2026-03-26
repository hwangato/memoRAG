use crate::config::AppConfig;
use crate::mlx_client::{ChatMessage, MlxClient};
use crate::models::Skill;
use crate::{AppDataDir, DbState};
use serde::Serialize;
use tauri::Emitter;
use uuid::Uuid;

#[derive(Clone, Serialize)]
struct SkillStreamChunk {
    content: String,
    skill_id: String,
}

#[derive(Clone, Serialize)]
struct SkillStreamDone {
    full_content: String,
    skill_id: String,
}

#[tauri::command]
pub fn list_skills(state: tauri::State<'_, DbState>) -> Result<Vec<Skill>, String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;
    let mut stmt = db
        .prepare("SELECT id, name, description, icon, system_prompt, user_prompt_template, parameters, is_builtin, is_enabled FROM skills ORDER BY is_builtin DESC, name ASC")
        .map_err(|e| e.to_string())?;

    let skills = stmt
        .query_map([], |row| {
            Ok(Skill {
                id: row.get(0)?,
                name: row.get(1)?,
                description: row.get(2)?,
                icon: row.get(3)?,
                system_prompt: row.get(4)?,
                user_prompt_template: row.get(5)?,
                parameters: row.get(6)?,
                is_builtin: row.get(7)?,
                is_enabled: row.get(8)?,
            })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    Ok(skills)
}

#[tauri::command]
pub fn create_skill(
    name: String,
    description: String,
    icon: String,
    system_prompt: String,
    user_prompt_template: String,
    state: tauri::State<'_, DbState>,
) -> Result<Skill, String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;
    let id = Uuid::new_v4().to_string();

    db.execute(
        "INSERT INTO skills (id, name, description, icon, system_prompt, user_prompt_template, parameters, is_builtin, is_enabled) VALUES (?1, ?2, ?3, ?4, ?5, ?6, '[]', 0, 1)",
        rusqlite::params![id, name, description, icon, system_prompt, user_prompt_template],
    )
    .map_err(|e| e.to_string())?;

    Ok(Skill {
        id,
        name,
        description,
        icon,
        system_prompt,
        user_prompt_template,
        parameters: "[]".to_string(),
        is_builtin: false,
        is_enabled: true,
    })
}

#[tauri::command]
pub fn delete_skill(id: String, state: tauri::State<'_, DbState>) -> Result<bool, String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;
    let affected = db
        .execute(
            "DELETE FROM skills WHERE id = ?1 AND is_builtin = 0",
            rusqlite::params![id],
        )
        .map_err(|e| e.to_string())?;
    Ok(affected > 0)
}

#[tauri::command]
pub async fn execute_skill(
    skill_id: String,
    input: String,
    app: tauri::AppHandle,
    state: tauri::State<'_, DbState>,
    app_data: tauri::State<'_, AppDataDir>,
) -> Result<(), String> {
    let config = AppConfig::load(&app_data.0);
    let client = MlxClient::new(&config.mlx_base_url, &config.mlx_api_key);

    // Load skill
    let (system_prompt, user_template) = {
        let db = state.0.lock().map_err(|e| e.to_string())?;
        let result: (String, String) = db
            .query_row(
                "SELECT system_prompt, user_prompt_template FROM skills WHERE id = ?1",
                rusqlite::params![skill_id],
                |row| Ok((row.get(0)?, row.get(1)?)),
            )
            .map_err(|e| e.to_string())?;
        result
    };

    let user_content = user_template.replace("{{input}}", &input);

    let messages = vec![
        ChatMessage {
            role: "system".to_string(),
            content: serde_json::Value::String(system_prompt),
        },
        ChatMessage {
            role: "user".to_string(),
            content: serde_json::Value::String(user_content),
        },
    ];

    let skill_id_clone = skill_id.clone();
    let app_clone = app.clone();

    let full_content = client
        .chat_stream(
            &config.chat_model,
            messages,
            Some(0.7),
            Some(4096),
            |chunk| {
                let _ = app_clone.emit(
                    "skill-stream-chunk",
                    SkillStreamChunk {
                        content: chunk.to_string(),
                        skill_id: skill_id_clone.clone(),
                    },
                );
            },
        )
        .await?;

    let _ = app.emit(
        "skill-stream-done",
        SkillStreamDone {
            full_content,
            skill_id,
        },
    );

    Ok(())
}
