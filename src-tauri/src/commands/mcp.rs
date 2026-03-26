use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct McpServerConfig {
    pub name: String,
    #[serde(rename = "type")]
    pub transport_type: String,
    #[serde(default)]
    pub command: Option<String>,
    #[serde(default)]
    pub args: Option<Vec<String>>,
    #[serde(default)]
    pub url: Option<String>,
    #[serde(default)]
    pub env: Option<HashMap<String, String>>,
    #[serde(default = "default_true")]
    #[serde(rename = "isActive")]
    pub is_active: bool,
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Serialize, Deserialize)]
struct McpConfig {
    #[serde(rename = "mcpServers")]
    mcp_servers: HashMap<String, McpServerConfig>,
}

fn get_mcp_config_path() -> Result<PathBuf, String> {
    let home = dirs::home_dir().ok_or("Could not determine home directory")?;
    Ok(home.join(".memorag").join("mcp.json"))
}

fn ensure_mcp_config_exists() -> Result<PathBuf, String> {
    let config_path = get_mcp_config_path()?;
    if let Some(parent) = config_path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create config directory: {}", e))?;
    }
    if !config_path.exists() {
        fs::write(&config_path, r#"{"mcpServers":{}}"#)
            .map_err(|e| format!("Failed to create config file: {}", e))?;
    }
    Ok(config_path)
}

#[tauri::command]
pub fn load_mcp_config() -> Result<String, String> {
    let config_path = ensure_mcp_config_exists()?;
    fs::read_to_string(&config_path)
        .map_err(|e| format!("Failed to read MCP config: {}", e))
}

#[tauri::command]
pub fn save_mcp_config(config_json: String) -> Result<(), String> {
    // Validate that the JSON is parseable
    serde_json::from_str::<serde_json::Value>(&config_json)
        .map_err(|e| format!("Invalid JSON: {}", e))?;

    let config_path = ensure_mcp_config_exists()?;
    fs::write(&config_path, &config_json)
        .map_err(|e| format!("Failed to write MCP config: {}", e))
}

#[tauri::command]
pub fn delete_mcp_server(server_id: String) -> Result<(), String> {
    let config_path = ensure_mcp_config_exists()?;
    let content = fs::read_to_string(&config_path)
        .map_err(|e| format!("Failed to read MCP config: {}", e))?;

    let mut config: McpConfig = serde_json::from_str(&content)
        .map_err(|e| format!("Failed to parse MCP config: {}", e))?;

    if config.mcp_servers.remove(&server_id).is_none() {
        return Err(format!("Server '{}' not found", server_id));
    }

    let json = serde_json::to_string_pretty(&config)
        .map_err(|e| format!("Failed to serialize config: {}", e))?;
    fs::write(&config_path, json)
        .map_err(|e| format!("Failed to write MCP config: {}", e))
}

#[tauri::command]
pub fn toggle_mcp_server(server_id: String, is_active: bool) -> Result<(), String> {
    let config_path = ensure_mcp_config_exists()?;
    let content = fs::read_to_string(&config_path)
        .map_err(|e| format!("Failed to read MCP config: {}", e))?;

    let mut config: McpConfig = serde_json::from_str(&content)
        .map_err(|e| format!("Failed to parse MCP config: {}", e))?;

    let server = config.mcp_servers.get_mut(&server_id)
        .ok_or_else(|| format!("Server '{}' not found", server_id))?;
    server.is_active = is_active;

    let json = serde_json::to_string_pretty(&config)
        .map_err(|e| format!("Failed to serialize config: {}", e))?;
    fs::write(&config_path, json)
        .map_err(|e| format!("Failed to write MCP config: {}", e))
}
