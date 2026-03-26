use crate::config::AppConfig;
use crate::mlx_client::MlxClient;
use crate::models::HealthStatus;
use crate::{AppDataDir, DbState};

#[tauri::command]
pub async fn check_health(
    state: tauri::State<'_, DbState>,
    app_data: tauri::State<'_, AppDataDir>,
) -> Result<HealthStatus, String> {
    let db_connected = state.0.lock().is_ok();

    let config = AppConfig::load(&app_data.0);
    let client = MlxClient::new(&config.mlx_base_url, &config.mlx_api_key);
    let mlx_connected = client.health_check().await;

    Ok(HealthStatus {
        version: env!("CARGO_PKG_VERSION").to_string(),
        db_connected,
        mlx_connected,
    })
}

#[tauri::command]
pub fn get_config(
    app_data: tauri::State<'_, AppDataDir>,
) -> Result<crate::config::AppConfig, String> {
    Ok(AppConfig::load(&app_data.0))
}

#[tauri::command]
pub fn save_config(
    config: crate::config::AppConfig,
    app_data: tauri::State<'_, AppDataDir>,
) -> Result<(), String> {
    config.save(&app_data.0);
    Ok(())
}
