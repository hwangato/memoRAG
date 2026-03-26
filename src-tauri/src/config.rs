use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppConfig {
    pub mlx_base_url: String,
    pub mlx_api_key: String,
    pub chat_model: String,
    pub embedding_model: String,
    pub ocr_model: String,
    pub top_k: usize,
    pub similarity_threshold: f32,
    pub max_context_tokens: usize,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            mlx_base_url: "http://localhost:8000".to_string(),
            mlx_api_key: "12345".to_string(),
            chat_model: "Qwen3.5-9B-MLX-4bit".to_string(),
            embedding_model: "Qwen3-Embedding-0.6B".to_string(),
            ocr_model: "DeepSeek-OCR-8bit".to_string(),
            top_k: 5,
            similarity_threshold: 0.3,
            max_context_tokens: 4096,
        }
    }
}

impl AppConfig {
    pub fn load(app_dir: &PathBuf) -> Self {
        let path = app_dir.join("config.json");
        if path.exists() {
            if let Ok(data) = fs::read_to_string(&path) {
                if let Ok(config) = serde_json::from_str(&data) {
                    return config;
                }
            }
        }
        let config = Self::default();
        config.save(app_dir);
        config
    }

    pub fn save(&self, app_dir: &PathBuf) {
        let path = app_dir.join("config.json");
        if let Ok(data) = serde_json::to_string_pretty(self) {
            let _ = fs::write(path, data);
        }
    }
}
