use super::hydra_launcher::get_hydra_auth_tokens;
use crate::models::{HydraAchievement, HydraGameAchievements};
use anyhow::{Context, Result};
use reqwest::StatusCode;

pub struct HydraApi;

impl HydraApi {
    async fn send_achievements_request(
        client: &reqwest::Client,
        url: &str,
        access_token: Option<&str>,
    ) -> Result<reqwest::Response> {
        let backoff_ms = [250u64, 600u64];
        let mut last_err: Option<reqwest::Error> = None;

        for attempt in 0..=backoff_ms.len() {
            let mut request = client
                .get(url)
                .header("User-Agent", "Hydra-Achievement-Manager");

            if let Some(token) = access_token.map(str::trim).filter(|t| !t.is_empty()) {
                request = request.header("Authorization", format!("Bearer {}", token));
            }

            match request.send().await {
                Ok(resp) => return Ok(resp),
                Err(e) => {
                    let is_transient = e.is_connect() || e.is_timeout() || e.is_request();
                    if is_transient && attempt < backoff_ms.len() {
                        log::warn!(
                            "Hydra API transient transport error (attempt {}): {}",
                            attempt + 1,
                            e
                        );
                        tokio::time::sleep(std::time::Duration::from_millis(backoff_ms[attempt]))
                            .await;
                        last_err = Some(e);
                        continue;
                    }
                    log::error!("Hydra API Request Failed (reqwest): Error={:?}", e);
                    return Err(anyhow::anyhow!("Failed to fetch from Hydra API: {}", e));
                }
            }
        }

        let err = last_err.expect("retry loop must capture last error");
        Err(anyhow::anyhow!("Failed to fetch from Hydra API: {}", err))
    }

    async fn try_refresh_access_token(
        client: &reqwest::Client,
        base_url: &str,
        refresh_token: &str,
    ) -> Option<String> {
        let refresh_url = format!("{}/auth/refresh", base_url);
        let response = client
            .post(&refresh_url)
            .header("User-Agent", "Hydra-Achievement-Manager")
            .json(&serde_json::json!({ "refreshToken": refresh_token }))
            .send()
            .await
            .ok()?;

        if !response.status().is_success() {
            return None;
        }

        let body = response.json::<serde_json::Value>().await.ok()?;
        body.get("accessToken")
            .or_else(|| body.get("access_token"))
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(String::from)
    }

    /// Busca achievements de um jogo usando a API Hydra
    pub async fn get_game_achievements(
        game_id: &str,
        language: Option<&str>,
        custom_db_path: Option<&str>,
    ) -> Result<HydraGameAchievements> {
        let base_url = std::env::var("HYDRA_API_URL")
            .unwrap_or_else(|_| "https://hydra-api-us-east-1.losbroxas.org".to_string());
        let base_url = base_url.trim_end_matches('/');

        let mut final_url = format!("{}/games/steam/{}/achievements", base_url, game_id);

        if let Some(lang) = language {
            let clean_lang = lang.trim();
            if !clean_lang.is_empty() {
                final_url.push_str("?language=");
                final_url.push_str(clean_lang);
            }
        }

        log::info!("Fetching Hydra achievements from: {}", final_url);

        let client = crate::utils::http::get_client().map_err(|e| {
            log::error!("Failed to create HTTP client: {}", e);
            anyhow::anyhow!("Internal HTTP client error: {}", e)
        })?;

        let auth_tokens = match get_hydra_auth_tokens(custom_db_path) {
            Ok(tokens) => tokens,
            Err(err) => {
                log::warn!("[Hydra API] Could not read Hydra auth tokens: {}", err);
                None
            }
        };

        if auth_tokens.is_none() {
            log::warn!("[Hydra API] No Hydra accessToken found in hydra-db");
        }

        let mut response = Self::send_achievements_request(
            &client,
            &final_url,
            auth_tokens.as_ref().map(|t| t.access_token.as_str()),
        )
        .await?;

        if response.status() == StatusCode::UNAUTHORIZED {
            if let Some(refresh_token) = auth_tokens
                .as_ref()
                .and_then(|t| t.refresh_token.as_deref())
            {
                log::info!("[Hydra API] Access token rejected (401), attempting token refresh");
                if let Some(new_token) =
                    Self::try_refresh_access_token(&client, base_url, refresh_token).await
                {
                    response =
                        Self::send_achievements_request(&client, &final_url, Some(&new_token))
                            .await?;
                }
            }
        }

        let status = response.status();
        if !status.is_success() {
            let error_text = response.text().await.unwrap_or_default();
            log::error!(
                "Hydra API error status: {} body: {}",
                status,
                error_text
            );
            anyhow::bail!("Hydra API returned status {}: {}", status, error_text);
        }

        let mut achievements: Vec<HydraAchievement> = response
            .json()
            .await
            .context("Failed to parse Hydra API response")?;

        for ach in &mut achievements {
            if ach.percent.is_none() {
                ach.percent = ach.global_unlock_percentage;
            }
        }

        Ok(HydraGameAchievements {
            game_id: game_id.to_string(),
            achievements,
        })
    }

    /// Busca um achievement específico pelo nome
    pub fn get_achievement_by_name(
        game_achievements: &HydraGameAchievements,
        achievement_name: &str,
    ) -> Option<HydraAchievement> {
        game_achievements
            .achievements
            .iter()
            .find(|ach| ach.name == achievement_name)
            .cloned()
    }
}
