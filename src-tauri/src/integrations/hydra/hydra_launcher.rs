use super::hydra_level_db::{read_all_kv_pairs};
use super::hydra_types::{HydraAuthTokens, HydraConnectionProfile};
use serde_json::Value;
use std::path::PathBuf;

pub fn get_hydra_profile(custom_path: Option<&str>) -> Result<Option<HydraConnectionProfile>, String> {
    log::info!("[Hydra Profile] get_hydra_profile called. custom_path={:?}", custom_path);

    let db_path = hydra_db_path(custom_path)
        .ok_or_else(|| "Could not resolve Hydra database path".to_string())?;

    log::info!("[Hydra Profile] Database path resolved to: {}", db_path.display());

    if !db_path.exists() {
        log::warn!("[Hydra Profile] Database path does not exist: {}", db_path.display());
        return Ok(None);
    }

    let pairs = read_all_kv_pairs(&db_path)?;
    log::info!("[Hydra Profile] Read {} key-value pairs from database", pairs.len());

    let auth_count = pairs.keys().filter(|k| k.as_slice() == b"auth" || k.as_slice() == b"user").count();
    log::info!("[Hydra Profile] Found {} 'auth'/'user' keys", auth_count);

    for (key, value) in &pairs {
        if key == b"auth" || key == b"user" {
            log::info!("[Hydra Profile] Trying to parse key: {:?}", String::from_utf8_lossy(key));
            if let Ok(v) = serde_json::from_slice::<Value>(value) {
                if let Some(profile) = find_profile_value(&v) {
                    if let Ok(p) = serde_json::from_value::<HydraConnectionProfile>(profile.clone()) {
                        log::info!("[Hydra Profile] Profile found via '{}' key: displayName={}", String::from_utf8_lossy(key), p.display_name);
                        return Ok(Some(p));
                    } else {
                        log::warn!("[Hydra Profile] Found profile value but failed to deserialize into HydraConnectionProfile");
                    }
                }
            } else {
                log::warn!("[Hydra Profile] Failed to parse JSON for key: {:?}", String::from_utf8_lossy(key));
            }
        }
    }

    log::info!("[Hydra Profile] No profile found in 'auth'/'user' keys, trying all entries...");

    for (_, value) in &pairs {
        if let Ok(v) = serde_json::from_slice::<Value>(value) {
            if let Some(profile) = find_profile_value(&v) {
                if let Ok(p) = serde_json::from_value::<HydraConnectionProfile>(profile.clone()) {
                    log::info!("[Hydra Profile] Profile found in fallback scan: displayName={}", p.display_name);
                    return Ok(Some(p));
                }
            }
        }
    }

    log::warn!("[Hydra Profile] No profile found in any key-value pair");
    Ok(None)
}

fn hydra_db_path(custom_path: Option<&str>) -> Option<PathBuf> {
    if let Some(path) = custom_path {
        let trimmed = path.trim();
        if !trimmed.is_empty() {
            return Some(crate::parser::expand_path(trimmed));
        }
    }
    dirs::config_dir().map(|dir| dir.join("hydralauncher").join("hydra-db"))
}

fn find_profile_value(value: &Value) -> Option<&Value> {
    match value {
        Value::Object(map) => {
            let has_profile_fields = map.contains_key("id")
                && map.contains_key("displayName")
                && map.contains_key("profileImageUrl");

            if has_profile_fields {
                return Some(value);
            }

            map.values().find_map(find_profile_value)
        }
        Value::Array(items) => items.iter().find_map(find_profile_value),
        _ => None,
    }
}

pub fn get_hydra_auth_tokens(custom_path: Option<&str>) -> Result<Option<HydraAuthTokens>, String> {
    let db_path = hydra_db_path(custom_path)
        .ok_or_else(|| "Could not resolve Hydra database path".to_string())?;

    if !db_path.exists() {
        return Ok(None);
    }

    let pairs = read_all_kv_pairs(&db_path)?;

    // 1. Prefer exact "auth" key (latest WAL .log entry)
    if let Some(value) = pairs.get(b"auth".as_slice()) {
        if let Some(tokens) = parse_auth_tokens_from_slice(value) {
            return Ok(Some(tokens));
        }
    }

    // 2. Check LevelDB internal keys for "auth" (e.g. "auth\x01<seq>")
    for (key, value) in &pairs {
        if key.starts_with(b"auth\x01") {
            if let Some(tokens) = parse_auth_tokens_from_slice(value) {
                return Ok(Some(tokens));
            }
        }
    }

    // 3. Fallback scan across all entries for an object containing accessToken
    for (_, value) in &pairs {
        if let Some(tokens) = parse_auth_tokens_from_slice(value) {
            return Ok(Some(tokens));
        }
    }

    Ok(None)
}

fn parse_auth_tokens_from_slice(bytes: &[u8]) -> Option<HydraAuthTokens> {
    let value = serde_json::from_slice::<Value>(bytes).ok()?;
    find_auth_tokens_value(&value)
}

fn find_auth_tokens_value(value: &Value) -> Option<HydraAuthTokens> {
    match value {
        Value::Object(map) => {
            if let Some(access_token) = map
                .get("accessToken")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
            {
                let refresh_token = map
                    .get("refreshToken")
                    .and_then(|v| v.as_str())
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .map(String::from);
                let token_expiration_timestamp = map
                    .get("tokenExpirationTimestamp")
                    .and_then(|v| v.as_u64());

                return Some(HydraAuthTokens {
                    access_token: access_token.to_string(),
                    refresh_token,
                    token_expiration_timestamp,
                });
            }

            map.values().find_map(find_auth_tokens_value)
        }
        Value::Array(items) => items.iter().find_map(find_auth_tokens_value),
        _ => None,
    }
}
