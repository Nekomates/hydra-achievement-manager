use crate::integrations::hydra::HydraApi;
use crate::integrations::steam::SteamWebApi;
use crate::models::{ExportProgress, HydraAchievement};
use anyhow::{Context, Result};
use std::fs;
use std::path::PathBuf;
use std::sync::{
    atomic::{AtomicUsize, Ordering},
    Arc,
};
use tauri::{AppHandle, Emitter};

pub struct AchievementExporter;

impl AchievementExporter {
    fn map_hydra_language(language: &str) -> &'static str {
        match language {
            "en-US" => "en",
            "es-ES" => "es",
            "ru-RU" => "ru",
            "pt-BR" => "pt",
            _ => "en",
        }
    }

    fn map_steam_language(language: &str) -> &'static str {
        match language {
            "pt-BR" => "brazilian",
            "es-ES" => "spanish",
            "ru-RU" => "russian",
            "fr-FR" => "french",
            "de-DE" => "german",
            "it-IT" => "italian",
            "ja-JP" => "japanese",
            "zh-CN" => "schinese",
            _ => "english",
        }
    }

    async fn fetch_achievements_for_export(
        game_id: &str,
        language: &str,
        app_handle: &AppHandle,
    ) -> Result<Vec<HydraAchievement>> {
        let settings = crate::utils::settings::load_settings_or_default(app_handle);
        let hydra_db_path = settings.get("hydraDbPath").and_then(|v| v.as_str());
        let selected_api = settings
            .get("selectedApi")
            .and_then(|v| v.as_str())
            .unwrap_or("hydra");
        let steam_api_key = settings
            .get("steamApiKey")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim();

        let hydra_language = Self::map_hydra_language(language);
        let steam_language = Self::map_steam_language(language);

        if selected_api == "steam" && !steam_api_key.is_empty() {
            if let Ok(app_id) = game_id.parse::<u32>() {
                match SteamWebApi::get_game_achievements(app_id, steam_api_key, steam_language).await {
                    Ok(steam_achs) if !steam_achs.is_empty() => {
                        return Ok(Self::steam_to_hydra_list(steam_achs));
                    }
                    Ok(_) => {}
                    Err(e) => {
                        log::warn!("Steam Web API export fetch failed, falling back to Hydra: {}", e);
                    }
                }
            }
        }

        match HydraApi::get_game_achievements(game_id, Some(hydra_language), hydra_db_path).await {
            Ok(res) => Ok(res.achievements),
            Err(hydra_err) => {
                if !steam_api_key.is_empty() {
                    if let Ok(app_id) = game_id.parse::<u32>() {
                        if let Ok(steam_achs) =
                            SteamWebApi::get_game_achievements(app_id, steam_api_key, steam_language).await
                        {
                            if !steam_achs.is_empty() {
                                return Ok(Self::steam_to_hydra_list(steam_achs));
                            }
                        }
                    }
                }
                Err(hydra_err).context("Failed to fetch achievements from Hydra API")
            }
        }
    }

    fn steam_to_hydra_list(steam_achs: Vec<crate::models::SteamAchievement>) -> Vec<HydraAchievement> {
        steam_achs
            .into_iter()
            .map(|a| HydraAchievement {
                name: a.apiname.clone(),
                display_name: a.name.unwrap_or(a.apiname),
                description: a.description.unwrap_or_default(),
                icon: a.icon.unwrap_or_default(),
                icongray: a.icongray.unwrap_or_default(),
                hidden: a.hidden,
                points: None,
                percent: Some(a.percent),
                global_unlock_percentage: Some(a.percent),
            })
            .collect()
    }

    /// Exporta achievements para um diretório
    pub async fn export_achievements(
        game_id: &str,
        export_dir: PathBuf,
        language: &str,
        app_handle: &AppHandle,
    ) -> Result<()> {
        let images_dir = export_dir.join("images");
        fs::create_dir_all(&images_dir).context("Failed to create images directory")?;

        let achievements = Self::fetch_achievements_for_export(game_id, language, app_handle).await?;
        let total = achievements.len();
        if total == 0 {
            anyhow::bail!("No achievements found to export");
        }

        let client = crate::utils::http::get_client()
            .map_err(|e| anyhow::anyhow!("Failed to create HTTP client: {}", e))?
            .clone();

        let completed = Arc::new(AtomicUsize::new(0));
        let indexed: Vec<(usize, HydraAchievement)> = achievements.iter().cloned().enumerate().collect();

        for chunk in indexed.chunks(8) {
            let mut handles = Vec::with_capacity(chunk.len());
            for (index, ach) in chunk {
                let index_num = index + 1;
                let client = client.clone();
                let images_dir = images_dir.clone();
                let app_handle = app_handle.clone();
                let completed = Arc::clone(&completed);
                let ach = ach.clone();

                handles.push(tokio::spawn(async move {
                    let normal_path = images_dir.join(format!("{}.jpg", index_num));
                    let gray_path = images_dir.join(format!("{}_gray.jpg", index_num));

                    if !ach.icon.trim().is_empty() {
                        match client.get(&ach.icon).send().await {
                            Ok(resp) if resp.status().is_success() => {
                                if let Ok(normal_bytes) = resp.bytes().await {
                                    let _ = fs::write(&normal_path, &normal_bytes);
                                    if let Ok(img) = image::load_from_memory(&normal_bytes) {
                                        let _ = img.grayscale().save(&gray_path);
                                    } else if !ach.icongray.trim().is_empty() {
                                        if let Ok(gr) = client.get(&ach.icongray).send().await {
                                            if let Ok(gb) = gr.bytes().await {
                                                let _ = fs::write(&gray_path, &gb);
                                            }
                                        }
                                    }
                                }
                            }
                            Ok(resp) => {
                                log::warn!("Icon download status {} for {}", resp.status(), ach.name);
                            }
                            Err(e) => {
                                log::warn!("Failed to download icon for {}: {}", ach.name, e);
                            }
                        }
                    }

                    let current = completed.fetch_add(1, Ordering::Relaxed) + 1;
                    let progress = ExportProgress {
                        current,
                        total,
                        name: ach.display_name,
                        icon: ach.icon,
                    };
                    if let Err(e) = app_handle.emit("export-progress", progress) {
                        log::error!("Failed to emit export progress: {}", e);
                    }
                }));
            }

            for handle in handles {
                let _ = handle.await;
            }
        }

        let mut json_data = Vec::with_capacity(total);
        for (index, ach) in achievements.iter().enumerate() {
            let index_num = index + 1;
            json_data.push(serde_json::json!({
                "name": ach.name,
                "displayName": ach.display_name,
                "description": ach.description,
                "hidden": if ach.hidden { 1 } else { 0 },
                "icon": format!("images/{}.jpg", index_num),
                "icongray": format!("images/{}_gray.jpg", index_num)
            }));
        }

        let json_path = export_dir.join("achievements.json");
        let json_string =
            serde_json::to_string_pretty(&json_data).context("Failed to serialize JSON")?;
        fs::write(&json_path, json_string).context("Failed to write JSON file")?;

        log::info!(
            "Achievements exported successfully to: {}",
            export_dir.display()
        );
        Ok(())
    }
}
