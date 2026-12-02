use crate::integrations::xbox::{
    authenticate_xbox_sisu, exchange_code_for_oauth_token, oauth_authorize_url,
    refresh_oauth_token, sanitize_xauth, XboxAchievement, XboxApi, XboxConnectionProfile,
    XboxGame, XboxUnlockResult,
};
use crate::utils::cache::CacheManager;
use crate::utils::settings::{load_settings_value, merge_settings};
use serde_json::{json, Value};
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc, Mutex,
};
use tauri::{AppHandle, Manager, Url, WebviewUrl, WebviewWindowBuilder, WindowEvent};
use tokio::time::{sleep, Duration};

struct StoredXboxSession {
    xauth: String,
    refresh_token: Option<String>,
    xuid: String,
}

fn load_stored_session(app_handle: &AppHandle) -> Result<Option<StoredXboxSession>, String> {
    let settings = load_settings_value(app_handle)?;
    let xauth = settings
        .get("xboxXauthToken")
        .and_then(Value::as_str)
        .unwrap_or("")
        .trim()
        .to_string();
    let refresh_token = settings
        .get("xboxRefreshToken")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());
    let xuid = settings
        .get("xboxXuid")
        .and_then(Value::as_str)
        .unwrap_or("")
        .trim()
        .to_string();

    if xauth.is_empty() && refresh_token.is_none() {
        return Ok(None);
    }

    Ok(Some(StoredXboxSession {
        xauth,
        refresh_token,
        xuid,
    }))
}

async fn save_xbox_session(
    app_handle: &AppHandle,
    xauth: &str,
    refresh_token: Option<&str>,
    profile: &XboxConnectionProfile,
) -> Result<(), String> {
    let mut patch = json!({
        "xboxXauthToken": xauth,
        "xboxXuid": profile.xuid,
        "xboxGamertag": profile.gamertag,
    });
    if let Some(rt) = refresh_token {
        patch["xboxRefreshToken"] = json!(rt);
    }
    merge_settings(app_handle, &patch)
}

async fn refresh_xbox_session(
    app_handle: &AppHandle,
    refresh_token: &str,
) -> Result<StoredXboxSession, String> {
    let oauth = refresh_oauth_token(refresh_token)
        .await
        .map_err(|e| e.to_string())?;
    let next_refresh = oauth
        .refresh_token
        .clone()
        .or_else(|| Some(refresh_token.to_string()));
    let session = authenticate_xbox_sisu(&oauth.access_token, next_refresh.clone())
        .await
        .map_err(|e| e.to_string())?;
    let profile = XboxApi::get_profile(&session.xauth)
        .await
        .map_err(|e| e.to_string())?;
    save_xbox_session(
        app_handle,
        &session.xauth,
        next_refresh.as_deref(),
        &profile,
    )
    .await?;

    Ok(StoredXboxSession {
        xauth: session.xauth,
        refresh_token: next_refresh,
        xuid: profile.xuid,
    })
}

async fn with_valid_xbox_session<F, Fut, T>(app_handle: &AppHandle, f: F) -> Result<T, String>
where
    F: Fn(String, String) -> Fut,
    Fut: std::future::Future<Output = Result<T, anyhow::Error>>,
{
    let Some(mut session) = load_stored_session(app_handle)? else {
        return Err("Xbox account not connected".to_string());
    };

    if session.xauth.is_empty() {
        if let Some(ref rt) = session.refresh_token {
            session = refresh_xbox_session(app_handle, rt).await?;
        } else {
            return Err("Xbox account not connected".to_string());
        }
    }

    match f(session.xauth.clone(), session.xuid.clone()).await {
        Ok(val) => Ok(val),
        Err(err) => {
            let err_str = err.to_string();
            let looks_unauthorized =
                err_str.contains("401") || err_str.to_lowercase().contains("unauthorized");
            if looks_unauthorized {
                if let Some(ref rt) = session.refresh_token {
                    log::info!("[Xbox] Access token rejected (401), refreshing via OAuth...");
                    let refreshed = refresh_xbox_session(app_handle, rt).await?;
                    return f(refreshed.xauth, refreshed.xuid)
                        .await
                        .map_err(|e| e.to_string());
                }
            }
            Err(err_str)
        }
    }
}

fn extract_oauth_code(url: &Url) -> Option<Result<String, String>> {
    if url.host_str() != Some("login.live.com") || url.path() != "/oauth20_desktop.srf" {
        return None;
    }

    let mut code: Option<String> = None;
    let mut error_desc: Option<String> = None;

    for (k, v) in url.query_pairs() {
        match k.as_ref() {
            "code" if !v.is_empty() => code = Some(v.to_string()),
            "error_description" if !v.is_empty() => error_desc = Some(v.to_string()),
            "error" if error_desc.is_none() && !v.is_empty() => error_desc = Some(v.to_string()),
            _ => {}
        }
    }

    if let Some(c) = code {
        return Some(Ok(c));
    }
    if let Some(err) = error_desc {
        return Some(Err(err));
    }
    None
}

#[tauri::command]
pub async fn login_xbox_oauth(app_handle: AppHandle) -> Result<XboxConnectionProfile, String> {
    let label = "xbox-oauth-login";
    if let Some(existing) = app_handle.get_webview_window(label) {
        let _ = existing.close();
        sleep(Duration::from_millis(120)).await;
    }

    let auth_url = oauth_authorize_url();
    let parsed_url = Url::parse(&auth_url).map_err(|e| e.to_string())?;

    let result_slot: Arc<Mutex<Option<Result<String, String>>>> = Arc::new(Mutex::new(None));
    let closed_flag = Arc::new(AtomicBool::new(false));

    let slot_nav = Arc::clone(&result_slot);
    let slot_load = Arc::clone(&result_slot);
    let closed_win = Arc::clone(&closed_flag);

    let window = WebviewWindowBuilder::new(&app_handle, label, WebviewUrl::External(parsed_url))
        .title("Xbox / Microsoft Sign-In")
        .inner_size(520.0, 720.0)
        .center()
        .resizable(true)
        .on_navigation(move |nav_url| {
            if let Some(res) = extract_oauth_code(nav_url) {
                if let Ok(mut guard) = slot_nav.lock() {
                    if guard.is_none() {
                        *guard = Some(res);
                    }
                }
                return false;
            }
            true
        })
        .on_page_load(move |_win, payload| {
            if let Some(res) = extract_oauth_code(payload.url()) {
                if let Ok(mut guard) = slot_load.lock() {
                    if guard.is_none() {
                        *guard = Some(res);
                    }
                }
            }
        })
        .build()
        .map_err(|e| format!("Failed to open Xbox login window: {e}"))?;

    window.on_window_event(move |event| {
        if matches!(event, WindowEvent::CloseRequested { .. } | WindowEvent::Destroyed) {
            closed_win.store(true, Ordering::SeqCst);
        }
    });

    let code = loop {
        if let Ok(mut guard) = result_slot.lock() {
            if let Some(res) = guard.take() {
                let _ = window.close();
                break res?;
            }
        }
        if closed_flag.load(Ordering::SeqCst) {
            return Err("Xbox login window closed before completing sign-in".to_string());
        }
        sleep(Duration::from_millis(120)).await;
    };

    let oauth = exchange_code_for_oauth_token(&code)
        .await
        .map_err(|e| e.to_string())?;
    let refresh_token = oauth.refresh_token.clone();
    let session = authenticate_xbox_sisu(&oauth.access_token, refresh_token.clone())
        .await
        .map_err(|e| e.to_string())?;
    let profile = XboxApi::get_profile(&session.xauth)
        .await
        .map_err(|e| e.to_string())?;

    save_xbox_session(
        &app_handle,
        &session.xauth,
        refresh_token.as_deref(),
        &profile,
    )
    .await?;

    Ok(profile)
}

#[tauri::command]
pub async fn login_xbox_with_xauth(
    xauth: String,
    app_handle: AppHandle,
) -> Result<XboxConnectionProfile, String> {
    let clean = sanitize_xauth(&xauth);
    if !clean.starts_with("XBL3.0 x=") {
        return Err("Invalid XBL3.0 token format".to_string());
    }

    let profile = XboxApi::get_profile(&clean)
        .await
        .map_err(|e| e.to_string())?;
    save_xbox_session(&app_handle, &clean, None, &profile).await?;
    Ok(profile)
}

#[tauri::command]
pub async fn logout_xbox(app_handle: AppHandle) -> Result<(), String> {
    merge_settings(
        &app_handle,
        &json!({
            "xboxXauthToken": "",
            "xboxRefreshToken": "",
            "xboxXuid": "",
            "xboxGamertag": "",
        }),
    )
}

#[tauri::command]
pub async fn get_xbox_connection_profile(
    app_handle: AppHandle,
) -> Result<Option<XboxConnectionProfile>, String> {
    if load_stored_session(&app_handle)?.is_none() {
        return Ok(None);
    }

    match with_valid_xbox_session(&app_handle, |xauth, _xuid| async move {
        XboxApi::get_profile(&xauth).await
    })
    .await
    {
        Ok(profile) => Ok(Some(profile)),
        Err(err) => {
            log::warn!("[Xbox] Failed to load connection profile: {}", err);
            Ok(None)
        }
    }
}

#[tauri::command]
pub async fn get_xbox_library_games(app_handle: AppHandle) -> Result<Vec<XboxGame>, String> {
    let (xauth, resolved_xuid, mut games) =
        with_valid_xbox_session(&app_handle, |xauth, xuid| async move {
            let mut resolved = xuid;
            if resolved.is_empty() {
                resolved = XboxApi::get_profile(&xauth).await?.xuid;
            }
            let list = XboxApi::get_games_list(&xauth, &resolved).await?;
            Ok((xauth, resolved, list))
        })
        .await?;

    let app_cache = CacheManager::load_if_enabled(&app_handle);
    if let Some(ref cache) = app_cache {
        for game in &mut games {
            let cache_key = format!("xbox:{}", game.title_id);
            if let Some(cached) = cache.games.get(&cache_key) {
                if let Some(cached_total) = cached.achievements_total {
                    if game.achievements_total == 0 || (cached_total == 0 && game.achievements_current == 0) {
                        game.achievements_total = cached_total as u32;
                    }
                }
                if game.achievements_current == 0 {
                    game.achievements_current = cached.achievements_current.unwrap_or(0) as u32;
                }
                if cached.is_event_based == Some(true) {
                    game.is_event_based = true;
                }
            }
        }
    }

    let missing_indices: Vec<(usize, String, bool)> = games
        .iter()
        .enumerate()
        .filter(|(_, g)| {
            let needs_counts =
                g.achievements_total == 0 && (g.total_gamerscore > 0 || g.achievements_current > 0);
            let needs_event_check = !g.is_xbox_360
                && !g.is_event_based
                && g.achievements_total > 0
                && app_cache
                    .as_ref()
                    .and_then(|c| c.games.get(&format!("xbox:{}", g.title_id)))
                    .and_then(|cg| cg.is_event_based)
                    .is_none();
            needs_counts || needs_event_check
        })
        .map(|(idx, g)| (idx, g.title_id.clone(), g.is_xbox_360))
        .take(24)
        .collect();

    if !missing_indices.is_empty() {
        let mut cache_updates: Vec<(String, Option<usize>, Option<usize>)> = Vec::new();
        let mut event_updates: Vec<(String, bool)> = Vec::new();
        for chunk in missing_indices.chunks(8) {
            let mut handles = Vec::with_capacity(chunk.len());
            for &(idx, ref tid, is_360) in chunk {
                let auth = xauth.clone();
                let xuid_c = resolved_xuid.clone();
                let title_id = tid.clone();
                handles.push(tokio::spawn(async move {
                    let res = XboxApi::get_achievements(&auth, &xuid_c, &title_id, is_360).await;
                    (idx, title_id, res)
                }));
            }

            for handle in handles {
                if let Ok((idx, title_id, Ok(achs))) = handle.await {
                    if !achs.is_empty() {
                        let total = achs.len();
                        let current = achs.iter().filter(|a| a.achieved).count();
                        let is_ev = achs.iter().any(|a| a.is_event_based);
                        games[idx].achievements_total = total as u32;
                        games[idx].achievements_current = current as u32;
                        if is_ev {
                            games[idx].is_event_based = true;
                        }
                        let key = format!("xbox:{}", title_id);
                        cache_updates.push((key.clone(), Some(total), Some(current)));
                        event_updates.push((key, is_ev));
                    }
                }
            }
        }

        if !cache_updates.is_empty() {
            let _ = CacheManager::update_games_counts_batch(&app_handle, &cache_updates);
        }
        if !event_updates.is_empty() {
            let _ = CacheManager::set_xbox_event_based_batch(&app_handle, &event_updates);
        }
    }

    Ok(games)
}

#[tauri::command]
pub async fn get_xbox_game_achievements(
    title_id: String,
    prefer_360: Option<bool>,
    app_handle: AppHandle,
) -> Result<Vec<XboxAchievement>, String> {
    let prefer = prefer_360.unwrap_or(false);
    let achs = with_valid_xbox_session(&app_handle, |xauth, xuid| {
        let tid = title_id.clone();
        async move {
            let mut resolved_xuid = xuid;
            if resolved_xuid.is_empty() {
                resolved_xuid = XboxApi::get_profile(&xauth).await?.xuid;
            }
            XboxApi::get_achievements(&xauth, &resolved_xuid, &tid, prefer).await
        }
    })
    .await?;

    let total = achs.len();
    let current = achs.iter().filter(|a| a.achieved).count();
    let is_ev = !achs.is_empty() && achs.iter().any(|a| a.is_event_based);
    let cache_key = format!("xbox:{}", title_id);
    let _ = CacheManager::update_games_counts_batch(
        &app_handle,
        &[(cache_key.clone(), Some(total), Some(current))],
    );
    let _ = CacheManager::set_xbox_event_based_batch(&app_handle, &[(cache_key, is_ev)]);

    Ok(achs)
}

#[tauri::command]
pub async fn unlock_xbox_achievements(
    title_id: String,
    service_config_id: String,
    achievement_ids: Vec<String>,
    app_handle: AppHandle,
) -> Result<XboxUnlockResult, String> {
    with_valid_xbox_session(&app_handle, |xauth, xuid| {
        let tid = title_id.clone();
        let scid = service_config_id.clone();
        let ids = achievement_ids.clone();
        async move {
            let mut resolved_xuid = xuid;
            if resolved_xuid.is_empty() {
                resolved_xuid = XboxApi::get_profile(&xauth).await?.xuid;
            }
            XboxApi::unlock_title_based_achievements(&xauth, &resolved_xuid, &scid, &tid, &ids)
                .await
        }
    })
    .await
}
