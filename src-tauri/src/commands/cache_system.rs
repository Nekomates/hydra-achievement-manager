use crate::utils::CacheManager;

/// Obtém o tamanho do cache
#[tauri::command]
pub async fn get_cache_size(app_handle: tauri::AppHandle) -> Result<String, String> {
    match CacheManager::get_cache_size(&app_handle) {
        Ok(size) => {
            if size < 1024 {
                Ok(format!("{} B", size))
            } else if size < 1024 * 1024 {
                Ok(format!("{:.2} KB", size as f64 / 1024.0))
            } else {
                Ok(format!("{:.2} MB", size as f64 / (1024.0 * 1024.0)))
            }
        }
        Err(e) => Err(e.to_string()),
    }
}

/// Limpa o cache
#[tauri::command]
pub async fn clear_cache(app_handle: tauri::AppHandle) -> Result<(), String> {
    CacheManager::clear_cache(&app_handle).map_err(|e| e.to_string())
}
