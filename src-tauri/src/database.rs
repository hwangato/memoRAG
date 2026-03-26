use rusqlite::{Connection, Result};
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

pub fn get_db_path(app_handle: &AppHandle) -> PathBuf {
    let app_dir = app_handle
        .path()
        .app_data_dir()
        .expect("Failed to get app data dir");
    let db_dir = app_dir.join("db");
    fs::create_dir_all(&db_dir).expect("Failed to create db directory");
    db_dir.join("memorag.db")
}

pub fn initialize(app_handle: &AppHandle) -> Result<Connection> {
    let db_path = get_db_path(app_handle);

    let app_dir = app_handle
        .path()
        .app_data_dir()
        .expect("Failed to get app data dir");
    fs::create_dir_all(app_dir.join("files")).expect("Failed to create files directory");

    let conn = Connection::open(db_path)?;
    conn.execute_batch("PRAGMA journal_mode=WAL;")?;
    conn.execute_batch("PRAGMA foreign_keys=ON;")?;

    run_migrations(&conn)?;
    seed_skills(&conn)?;
    Ok(conn)
}

fn run_migrations(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS knowledge_bases (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            description TEXT DEFAULT '',
            icon TEXT DEFAULT '📚',
            color TEXT DEFAULT '#7c3aed',
            chunk_size INTEGER DEFAULT 512,
            chunk_overlap INTEGER DEFAULT 64,
            document_count INTEGER DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS documents (
            id TEXT PRIMARY KEY,
            knowledge_base_id TEXT NOT NULL,
            file_name TEXT NOT NULL,
            file_type TEXT NOT NULL,
            file_path TEXT NOT NULL,
            content TEXT DEFAULT '',
            status TEXT DEFAULT 'pending',
            chunk_count INTEGER DEFAULT 0,
            file_size INTEGER DEFAULT 0,
            created_at TEXT NOT NULL,
            FOREIGN KEY (knowledge_base_id) REFERENCES knowledge_bases(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS chunks (
            id TEXT PRIMARY KEY,
            document_id TEXT NOT NULL,
            knowledge_base_id TEXT NOT NULL,
            content TEXT NOT NULL,
            embedding BLOB,
            page_number INTEGER,
            heading TEXT,
            position INTEGER NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
            FOREIGN KEY (knowledge_base_id) REFERENCES knowledge_bases(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS conversations (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            kb_ids TEXT DEFAULT '[]',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS messages (
            id TEXT PRIMARY KEY,
            conversation_id TEXT NOT NULL,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            citations TEXT DEFAULT '[]',
            created_at TEXT NOT NULL,
            FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS memories (
            id TEXT PRIMARY KEY,
            type TEXT NOT NULL,
            content TEXT NOT NULL,
            embedding BLOB,
            source TEXT DEFAULT '',
            relevance_score REAL DEFAULT 1.0,
            access_count INTEGER DEFAULT 0,
            created_at TEXT NOT NULL,
            last_accessed_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS skills (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            description TEXT DEFAULT '',
            icon TEXT DEFAULT '🔧',
            system_prompt TEXT NOT NULL,
            user_prompt_template TEXT DEFAULT '{{input}}',
            parameters TEXT DEFAULT '[]',
            is_builtin INTEGER DEFAULT 0,
            is_enabled INTEGER DEFAULT 1
        );

        CREATE INDEX IF NOT EXISTS idx_documents_kb ON documents(knowledge_base_id);
        CREATE INDEX IF NOT EXISTS idx_chunks_doc ON chunks(document_id);
        CREATE INDEX IF NOT EXISTS idx_chunks_kb ON chunks(knowledge_base_id);
        CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id);
        CREATE INDEX IF NOT EXISTS idx_memories_type ON memories(type);
        ",
    )?;

    // Migration: add embedding column if missing (for existing DBs)
    let _ = conn.execute("ALTER TABLE chunks ADD COLUMN embedding BLOB", []);
    let _ = conn.execute("ALTER TABLE memories ADD COLUMN embedding BLOB", []);

    Ok(())
}

fn seed_skills(conn: &Connection) -> Result<()> {
    let count: i64 = conn.query_row(
        "SELECT COUNT(*) FROM skills WHERE is_builtin = 1",
        [],
        |row| row.get(0),
    )?;

    if count > 0 {
        return Ok(());
    }

    let skills = vec![
        ("summary", "摘要生成", "📝", "对文档或选中内容生成摘要", "你是一个专业的文本摘要助手。请对用户提供的内容进行简洁准确的摘要，保留关键信息，使用条理清晰的结构。"),
        ("translate", "翻译", "🌐", "翻译为指定语言", "你是一个专业翻译。请将用户提供的内容翻译为目标语言，保持原文的语气和风格。如果用户没有指定目标语言，默认翻译为中文。"),
        ("keywords", "关键词提取", "🔑", "提取文档关键词和主题", "你是一个文本分析专家。请从用户提供的内容中提取关键词和核心主题，以列表形式输出。"),
        ("questions", "问题生成", "❓", "根据文档内容生成问答对", "你是一个教育专家。请根据用户提供的内容，生成5-10个有价值的问答对，帮助读者理解和记忆核心内容。"),
        ("rewrite", "内容改写", "✍️", "改写/润色文本", "你是一个专业的文字编辑。请对用户提供的内容进行润色和改写，使其更加流畅、专业，同时保持原意不变。"),
        ("explain_code", "代码解释", "💻", "解释代码逻辑", "你是一个资深程序员。请逐步解释用户提供的代码的逻辑、功能和关键实现细节，使用简洁易懂的语言。"),
        ("mindmap", "思维导图", "🧠", "生成文档的思维导图结构", "你是一个知识整理专家。请将用户提供的内容整理为思维导图的层级结构，使用缩进和标记符号表示层级关系。"),
    ];

    for (id, name, icon, desc, prompt) in skills {
        conn.execute(
            "INSERT OR IGNORE INTO skills (id, name, description, icon, system_prompt, is_builtin, is_enabled) VALUES (?1, ?2, ?3, ?4, ?5, 1, 1)",
            rusqlite::params![id, name, desc, icon, prompt],
        )?;
    }

    Ok(())
}
