use serde::Serialize;
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use std::sync::Arc;
use tauri::{AppHandle, Emitter, Manager};
use tokio::sync::Semaphore;
use tokio::task::JoinSet;

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SteamGameCountsPayload {
    pub current: usize,
    pub total: usize,
}

fn is_steam_configured(settings: &Value) -> bool {
    let bool_flag = |key: &str| settings.get(key).and_then(Value::as_bool).unwrap_or(false);
    let non_empty_str = |key: &str| {
        settings
            .get(key)
            .and_then(Value::as_str)
            .map(|s| !s.trim().is_empty())
            .unwrap_or(false)
    };
    bool_flag("steamIntegrationEnabled")
        || non_empty_str("steamId")
        || non_empty_str("steamApiKey")
        || bool_flag("steamDisclaimerAccepted")
}

/// Synchronizes all monitored sources (local/Hydra + Steam) in parallel in the Rust backend,
/// emitting incremental events so slow or failing sources never block the UI.
#[tauri::command]
pub async fn sync_monitored_hub(app_handle: AppHandle) -> Result<(), String> {
    let local_app = app_handle.clone();
    tokio::spawn(async move {
        let scan_app = local_app.clone();
        let scan_res = tokio::task::spawn_blocking(move || {
            let state = scan_app.state::<crate::AppState>();
            let lock = state.monitor.lock().map_err(|e| e.to_string())?;
            if let Some(monitor) = &*lock {
                Ok(monitor.get_current_achievements())
            } else {
                Err("Monitor not initialized".to_string())
            }
        })
        .await;

        let local_games = match scan_res {
            Ok(Ok(games)) => games,
            Ok(Err(err)) => {
                log::warn!("[SyncHub] Local scan skipped: {}", err);
                return;
            }
            Err(err) => {
                log::error!("[SyncHub] Local scan task panicked: {}", err);
                return;
            }
        };

        let _ = local_app.emit("monitored-local-updated", &local_games);

        let mut seen = HashSet::new();
        let mut unique_ids = Vec::new();
        for g in &local_games {
            if seen.insert(g.game_id.clone()) {
                unique_ids.push(g.game_id.clone());
            }
        }

        if !unique_ids.is_empty() {
            let names_app = local_app.clone();
            let ids_for_names = unique_ids.clone();
            tokio::spawn(async move {
                match super::game_lookup::get_game_names(ids_for_names, names_app.clone()).await {
                    Ok(names) if !names.is_empty() => {
                        let _ = names_app.emit("monitored-names-updated", &names);
                    }
                    Ok(_) => {}
                    Err(err) => {
                        log::warn!("[SyncHub] Failed to resolve local game names: {}", err);
                    }
                }
            });
        }

        let mut recent = local_games;
        recent.sort_by(|a, b| b.last_modified.cmp(&a.last_modified));
        let mut seen_recent = HashSet::new();
        let top_ids: Vec<String> = recent
            .into_iter()
            .filter(|g| seen_recent.insert(g.game_id.clone()))
            .take(10)
            .map(|g| g.game_id)
            .collect();

        if !top_ids.is_empty() {
            let totals_app = local_app.clone();
            tokio::spawn(async move {
                let sem = Arc::new(Semaphore::new(4));
                let mut set = JoinSet::new();
                for gid in top_ids {
                    let permit = match sem.clone().acquire_owned().await {
                        Ok(p) => p,
                        Err(_) => break,
                    };
                    let app = totals_app.clone();
                    set.spawn(async move {
                        let _permit = permit;
                        let state = app.state::<crate::AppState>();
                        let res = super::achievements::get_game_achievements(
                            gid.clone(),
                            None,
                            None,
                            state,
                            app.clone(),
                        )
                        .await;
                        (gid, res)
                    });
                }

                let mut totals: HashMap<String, usize> = HashMap::new();
                while let Some(joined) = set.join_next().await {
                    if let Ok((gid, Ok(val))) = joined {
                        let count = val
                            .get("achievements")
                            .and_then(Value::as_array)
                            .map(|a| a.len())
                            .unwrap_or(0);
                        totals.insert(gid, count);
                    }
                }

                if !totals.is_empty() {
                    let _ = totals_app.emit("monitored-api-totals-updated", &totals);
                }
            });
        }
    });

    let steam_app = app_handle.clone();
    tokio::spawn(async move {
        let settings = crate::utils::settings::load_settings_or_default(&steam_app);
        if !is_steam_configured(&settings) {
            return;
        }

        let state = steam_app.state::<crate::AppState>();
        let steam_games = match super::steam::get_steam_games(state, steam_app.clone()).await {
            Ok(games) => games,
            Err(err) => {
                log::warn!("[SyncHub] Steam games load failed: {}", err);
                return;
            }
        };

        let _ = steam_app.emit("monitored-steam-updated", &steam_games);

        let missing_ids: Vec<String> = steam_games
            .iter()
            .filter(|g| g.achievements_total == 0)
            .take(16)
            .map(|g| g.game_id.clone())
            .collect();

        if missing_ids.is_empty() {
            return;
        }

        let sem = Arc::new(Semaphore::new(4));
        let mut set = JoinSet::new();
        for gid in missing_ids {
            let permit = match sem.clone().acquire_owned().await {
                Ok(p) => p,
                Err(_) => break,
            };
            let app = steam_app.clone();
            set.spawn(async move {
                let _permit = permit;
                let state = app.state::<crate::AppState>();
                let res = super::achievements::get_game_achievements(
                    gid.clone(),
                    None,
                    Some(true),
                    state,
                    app.clone(),
                )
                .await;
                (gid, res)
            });
        }

        let mut counts: HashMap<String, SteamGameCountsPayload> = HashMap::new();
        while let Some(joined) = set.join_next().await {
            if let Ok((gid, Ok(val))) = joined {
                if let Some(achs) = val.get("achievements").and_then(Value::as_array) {
                    let current = achs
                        .iter()
                        .filter(|a| a.get("achieved").and_then(Value::as_bool).unwrap_or(false))
                        .count();
                    counts.insert(
                        gid,
                        SteamGameCountsPayload {
                            current,
                            total: achs.len(),
                        },
                    );
                }
            }
        }

        if !counts.is_empty() {
            let _ = steam_app.emit("monitored-steam-counts-updated", &counts);
        }
    });

    Ok(())
}
