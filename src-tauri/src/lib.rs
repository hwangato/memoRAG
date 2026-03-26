mod chunker;
mod commands;
mod config;
mod database;
mod mlx_client;
mod models;
mod parser;
mod search;

use rusqlite::Connection;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::Manager;

pub struct DbState(pub Mutex<Connection>);
pub struct AppDataDir(pub PathBuf);

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .expect("Failed to get app data dir");
            let db = database::initialize(&app.handle())
                .map_err(|e| Box::new(e) as Box<dyn std::error::Error>)?;
            app.manage(DbState(Mutex::new(db)));
            app.manage(AppDataDir(app_data_dir));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // Health & Config
            commands::health::check_health,
            commands::health::get_config,
            commands::health::save_config,
            // Knowledge Base
            commands::knowledge_base::create_knowledge_base,
            commands::knowledge_base::list_knowledge_bases,
            commands::knowledge_base::update_knowledge_base,
            commands::knowledge_base::delete_knowledge_base,
            // Document
            commands::document::import_documents,
            commands::document::list_documents,
            commands::document::get_document,
            commands::document::delete_document,
            // Conversation
            commands::conversation::create_conversation,
            commands::conversation::list_conversations,
            commands::conversation::get_conversation_messages,
            commands::conversation::delete_conversation,
            commands::conversation::send_message,
            // Memory
            commands::memory::list_memories,
            commands::memory::create_memory,
            commands::memory::update_memory,
            commands::memory::delete_memory,
            // Skill
            commands::skill::list_skills,
            commands::skill::create_skill,
            commands::skill::delete_skill,
            commands::skill::execute_skill,
            // MCP
            commands::mcp::load_mcp_config,
            commands::mcp::save_mcp_config,
            commands::mcp::delete_mcp_server,
            commands::mcp::toggle_mcp_server,
            // Skill FS
            commands::skill_fs::list_skills_fs,
            commands::skill_fs::import_skill_from_url,
            commands::skill_fs::upload_skill_folder,
            commands::skill_fs::toggle_skill_fs,
            commands::skill_fs::delete_skill_fs,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
