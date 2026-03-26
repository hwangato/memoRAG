use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct SkillInfo {
    pub name: String,
    pub display_name: String,
    pub description: String,
    pub icon: String,
    pub version: String,
    pub author: String,
    pub runtime: String,
    pub path: String,
    pub enabled: bool,
    pub categories: Vec<String>,
    pub keywords: Vec<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
struct PluginManifest {
    #[serde(default)]
    name: String,
    #[serde(default)]
    display_name: String,
    #[serde(default)]
    description: String,
    #[serde(default)]
    icon: String,
    #[serde(default)]
    version: String,
    #[serde(default)]
    author: String,
    #[serde(default)]
    runtime: String,
    #[serde(default)]
    categories: Vec<String>,
    #[serde(default)]
    keywords: Vec<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
struct SkillState {
    enabled: bool,
}

fn get_skills_dir() -> Result<PathBuf, String> {
    let home = dirs::home_dir().ok_or("Could not determine home directory")?;
    let skills_dir = home.join(".memorag").join("skills");
    fs::create_dir_all(&skills_dir)
        .map_err(|e| format!("Failed to create skills directory: {}", e))?;
    Ok(skills_dir)
}

fn get_skills_state_path() -> Result<PathBuf, String> {
    let home = dirs::home_dir().ok_or("Could not determine home directory")?;
    Ok(home.join(".memorag").join("skills_state.json"))
}

fn load_skills_state() -> Result<HashMap<String, SkillState>, String> {
    let state_path = get_skills_state_path()?;
    if !state_path.exists() {
        return Ok(HashMap::new());
    }
    let content = fs::read_to_string(&state_path)
        .map_err(|e| format!("Failed to read skills state: {}", e))?;
    serde_json::from_str(&content)
        .map_err(|e| format!("Failed to parse skills state: {}", e))
}

fn save_skills_state(state: &HashMap<String, SkillState>) -> Result<(), String> {
    let state_path = get_skills_state_path()?;
    if let Some(parent) = state_path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create directory: {}", e))?;
    }
    let json = serde_json::to_string_pretty(state)
        .map_err(|e| format!("Failed to serialize skills state: {}", e))?;
    fs::write(&state_path, json)
        .map_err(|e| format!("Failed to write skills state: {}", e))
}

fn read_plugin_manifest(skill_dir: &Path) -> Result<PluginManifest, String> {
    let manifest_path = skill_dir.join("plugin.json");
    if !manifest_path.exists() {
        return Err(format!("plugin.json not found in {}", skill_dir.display()));
    }
    let content = fs::read_to_string(&manifest_path)
        .map_err(|e| format!("Failed to read plugin.json: {}", e))?;
    serde_json::from_str(&content)
        .map_err(|e| format!("Failed to parse plugin.json: {}", e))
}

fn manifest_to_skill_info(
    manifest: PluginManifest,
    path: &Path,
    enabled: bool,
) -> SkillInfo {
    SkillInfo {
        name: manifest.name,
        display_name: manifest.display_name,
        description: manifest.description,
        icon: manifest.icon,
        version: manifest.version,
        author: manifest.author,
        runtime: manifest.runtime,
        path: path.to_string_lossy().to_string(),
        enabled,
        categories: manifest.categories,
        keywords: manifest.keywords,
    }
}

fn copy_dir_recursive(src: &Path, dst: &Path) -> Result<(), String> {
    fs::create_dir_all(dst)
        .map_err(|e| format!("Failed to create directory {}: {}", dst.display(), e))?;

    let entries = fs::read_dir(src)
        .map_err(|e| format!("Failed to read directory {}: {}", src.display(), e))?;

    for entry in entries {
        let entry = entry.map_err(|e| format!("Failed to read directory entry: {}", e))?;
        let src_path = entry.path();
        let dst_path = dst.join(entry.file_name());

        if src_path.is_dir() {
            copy_dir_recursive(&src_path, &dst_path)?;
        } else {
            fs::copy(&src_path, &dst_path)
                .map_err(|e| format!("Failed to copy {}: {}", src_path.display(), e))?;
        }
    }
    Ok(())
}

fn extract_repo_name(url: &str) -> Result<String, String> {
    let url_trimmed = url.trim_end_matches('/').trim_end_matches(".git");
    url_trimmed
        .rsplit('/')
        .next()
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
        .ok_or_else(|| format!("Could not extract repository name from URL: {}", url))
}

#[tauri::command]
pub fn list_skills_fs() -> Result<Vec<SkillInfo>, String> {
    let skills_dir = get_skills_dir()?;
    let state = load_skills_state()?;

    let mut skills = Vec::new();

    let entries = fs::read_dir(&skills_dir)
        .map_err(|e| format!("Failed to read skills directory: {}", e))?;

    for entry in entries {
        let entry = match entry {
            Ok(e) => e,
            Err(_) => continue,
        };
        let path = entry.path();
        if !path.is_dir() {
            continue;
        }

        let manifest = match read_plugin_manifest(&path) {
            Ok(m) => m,
            Err(_) => continue, // Skip folders without valid plugin.json
        };

        let enabled = state
            .get(&manifest.name)
            .map(|s| s.enabled)
            .unwrap_or(true);

        skills.push(manifest_to_skill_info(manifest, &path, enabled));
    }

    Ok(skills)
}

#[tauri::command]
pub async fn import_skill_from_url(url: String) -> Result<SkillInfo, String> {
    let repo_name = extract_repo_name(&url)?;
    let skills_dir = get_skills_dir()?;
    let target_dir = skills_dir.join(&repo_name);

    if target_dir.exists() {
        return Err(format!("Skill directory '{}' already exists", repo_name));
    }

    let output = tokio::process::Command::new("git")
        .arg("clone")
        .arg(&url)
        .arg(&target_dir)
        .output()
        .await
        .map_err(|e| format!("Failed to run git clone: {}", e))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        // Clean up on failure
        let _ = fs::remove_dir_all(&target_dir);
        return Err(format!("git clone failed: {}", stderr));
    }

    let manifest = match read_plugin_manifest(&target_dir) {
        Ok(m) => m,
        Err(_) => {
            // No plugin.json found — generate a default one from repo info
            let default_manifest = PluginManifest {
                name: repo_name.clone(),
                display_name: repo_name.clone(),
                description: format!("Imported from {}", url),
                icon: String::new(),
                version: "0.1.0".to_string(),
                author: String::new(),
                runtime: String::new(),
                categories: Vec::new(),
                keywords: Vec::new(),
            };
            let manifest_json = serde_json::to_string_pretty(&default_manifest)
                .map_err(|e| format!("Failed to serialize default plugin.json: {}", e))?;
            fs::write(target_dir.join("plugin.json"), manifest_json)
                .map_err(|e| format!("Failed to write default plugin.json: {}", e))?;
            default_manifest
        }
    };

    Ok(manifest_to_skill_info(manifest, &target_dir, true))
}

#[tauri::command]
pub fn upload_skill_folder(source_path: String) -> Result<SkillInfo, String> {
    let source = Path::new(&source_path);

    if !source.is_dir() {
        return Err(format!("Source path is not a directory: {}", source_path));
    }

    // Validate plugin.json exists in source first
    let manifest = read_plugin_manifest(source)?;

    let folder_name = source
        .file_name()
        .ok_or("Could not determine folder name")?
        .to_string_lossy()
        .to_string();

    let skills_dir = get_skills_dir()?;
    let target_dir = skills_dir.join(&folder_name);

    if target_dir.exists() {
        return Err(format!("Skill directory '{}' already exists", folder_name));
    }

    copy_dir_recursive(source, &target_dir)?;

    Ok(manifest_to_skill_info(manifest, &target_dir, true))
}

#[tauri::command]
pub fn toggle_skill_fs(name: String, enabled: bool) -> Result<(), String> {
    let mut state = load_skills_state()?;
    state.insert(name, SkillState { enabled });
    save_skills_state(&state)
}

#[tauri::command]
pub fn delete_skill_fs(name: String) -> Result<(), String> {
    let skills_dir = get_skills_dir()?;

    // Find the skill folder by reading plugin.json manifests
    let entries = fs::read_dir(&skills_dir)
        .map_err(|e| format!("Failed to read skills directory: {}", e))?;

    let mut found_path: Option<PathBuf> = None;
    for entry in entries {
        let entry = match entry {
            Ok(e) => e,
            Err(_) => continue,
        };
        let path = entry.path();
        if !path.is_dir() {
            continue;
        }
        if let Ok(manifest) = read_plugin_manifest(&path) {
            if manifest.name == name {
                found_path = Some(path);
                break;
            }
        }
    }

    let skill_path = found_path.ok_or_else(|| format!("Skill '{}' not found", name))?;

    fs::remove_dir_all(&skill_path)
        .map_err(|e| format!("Failed to delete skill directory: {}", e))?;

    // Remove from state
    let mut state = load_skills_state()?;
    state.remove(&name);
    save_skills_state(&state)?;

    Ok(())
}
