use anyhow::{anyhow, Context, Result};
use chrono::DateTime;
use serde_json::{json, Value};

use super::xbox_types::{XboxAchievement, XboxConnectionProfile, XboxGame, XboxUnlockResult};

const ZERO_UID: &str = "00000000-0000-0000-0000-000000000000";
const XAU_FAKE_SIGNATURE: &str =
    "RGFtbklHb3R0YU1ha2VUaGlzU3RyaW5nU3VwZXJMb25nSHVoLkRvbnRFdmVuS25vd1doYXRTaG91bGRCZUhlcmVEcmFmZlN0cmluZw==";

pub struct XboxApi;

impl XboxApi {
    fn build_client() -> Result<reqwest::Client> {
        reqwest::Client::builder()
            .gzip(true)
            .build()
            .context("Failed to build Xbox HTTP client")
    }

    /// Upgrade legacy `http://` Xbox CDN URLs to `https://` so Tauri's CSP allows them.
    fn normalize_image_url(url: &str) -> String {
        let trimmed = url.trim();
        if let Some(rest) = trimmed.strip_prefix("http://images-eds.xboxlive.com/") {
            format!("https://images-eds-ssl.xboxlive.com/{rest}")
        } else if let Some(rest) = trimmed.strip_prefix("http://dlassets.xboxlive.com/") {
            format!("https://dlassets-ssl.xboxlive.com/{rest}")
        } else if let Some(rest) = trimmed.strip_prefix("http://") {
            format!("https://{rest}")
        } else {
            trimmed.to_string()
        }
    }

    fn parse_rfc3339_unix(s: Option<&str>) -> Option<i64> {
        let raw = s?.trim();
        if raw.is_empty() || raw.starts_with("0001-01-01") {
            return None;
        }
        DateTime::parse_from_rfc3339(raw)
            .ok()
            .map(|dt| dt.timestamp())
    }

    pub async fn get_profile(xauth: &str) -> Result<XboxConnectionProfile> {
        let client = Self::build_client()?;
        let url = "https://profile.xboxlive.com/users/me/profile/settings?settings=Gamertag,Gamerscore,GameDisplayPicRaw,AccountTier";

        let resp = client
            .get(url)
            .header("Authorization", xauth)
            .header("Accept", "application/json")
            .header("Accept-Language", "en-US")
            .header("x-xbl-contract-version", "2")
            .send()
            .await
            .context("Failed to request Xbox profile")?;

        let status = resp.status();
        let text = resp.text().await.unwrap_or_default();
        if !status.is_success() {
            return Err(anyhow!("Xbox profile API returned {} ({})", status, text));
        }

        let json: Value = serde_json::from_str(&text).context("Invalid Xbox profile JSON")?;
        let user = json
            .get("profileUsers")
            .and_then(Value::as_array)
            .and_then(|arr| arr.first())
            .ok_or_else(|| anyhow!("Xbox profile response missing profileUsers"))?;

        let xuid = user
            .get("id")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();

        let mut gamertag = String::new();
        let mut gamerscore: u64 = 0;
        let mut gamerpic_url: Option<String> = None;
        let mut account_tier: Option<String> = None;

        if let Some(settings) = user.get("settings").and_then(Value::as_array) {
            for item in settings {
                let id = item.get("id").and_then(Value::as_str).unwrap_or("");
                let val = item.get("value").and_then(Value::as_str).unwrap_or("");
                match id {
                    "Gamertag" => gamertag = val.to_string(),
                    "Gamerscore" => gamerscore = val.parse::<u64>().unwrap_or(0),
                    "GameDisplayPicRaw" if !val.is_empty() => {
                        gamerpic_url = Some(Self::normalize_image_url(val));
                    }
                    "AccountTier" if !val.is_empty() => {
                        account_tier = Some(val.to_string());
                    }
                    _ => {}
                }
            }
        }

        if xuid.is_empty() {
            return Err(anyhow!("Xbox profile missing XUID"));
        }

        Ok(XboxConnectionProfile {
            xuid,
            gamertag: if gamertag.is_empty() {
                "Xbox User".to_string()
            } else {
                gamertag
            },
            gamerscore,
            gamerpic_url,
            account_tier,
            available: true,
        })
    }

    pub async fn get_games_list(xauth: &str, xuid: &str) -> Result<Vec<XboxGame>> {
        let client = Self::build_client()?;
        let url = format!(
            "https://titlehub.xboxlive.com/users/xuid({})/titles/titleHistory/decoration/Achievement,detail,scid?maxItems=10000",
            xuid
        );

        let resp = client
            .get(&url)
            .header("Authorization", xauth)
            .header("Accept", "application/json")
            .header("Accept-Language", "en-US")
            .header("x-xbl-contract-version", "2")
            .send()
            .await
            .context("Failed to request Xbox games list")?;

        let status = resp.status();
        let text = resp.text().await.unwrap_or_default();
        if !status.is_success() {
            return Err(anyhow!("Xbox TitleHub API returned {} ({})", status, text));
        }

        let json: Value = serde_json::from_str(&text).context("Invalid Xbox TitleHub JSON")?;
        let titles = json
            .get("titles")
            .and_then(Value::as_array)
            .cloned()
            .unwrap_or_default();

        let mut games = Vec::new();
        for item in titles {
            let title_id = item
                .get("titleId")
                .and_then(Value::as_str)
                .unwrap_or("")
                .trim()
                .to_string();
            let name = item
                .get("name")
                .and_then(Value::as_str)
                .unwrap_or("")
                .trim()
                .to_string();
            if title_id.is_empty() || name.is_empty() {
                continue;
            }

            let ach = item.get("achievement");
            let mut total = ach
                .and_then(|a| a.get("totalAchievements"))
                .and_then(Value::as_u64)
                .unwrap_or(0) as u32;
            let current = ach
                .and_then(|a| a.get("currentAchievements"))
                .and_then(Value::as_u64)
                .unwrap_or(0) as u32;
            let progress_pct = ach
                .and_then(|a| a.get("progressPercentage"))
                .and_then(|v| {
                    v.as_f64()
                        .or_else(|| v.as_str().and_then(|s| s.parse::<f64>().ok()))
                })
                .unwrap_or(0.0);
            if total == 0 && current > 0 && progress_pct > 0.0 {
                total = (((current as f64) * 100.0) / progress_pct).round().max(current as f64) as u32;
            }
            let current_gs = ach
                .and_then(|a| a.get("currentGamerscore"))
                .and_then(Value::as_u64)
                .unwrap_or(0) as u32;
            let total_gs = ach
                .and_then(|a| a.get("totalGamerscore"))
                .and_then(Value::as_u64)
                .unwrap_or(0) as u32;

            let scid = item
                .get("serviceConfigId")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            let display_image = item
                .get("displayImage")
                .and_then(Value::as_str)
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(Self::normalize_image_url);
            let last_time_played = Self::parse_rfc3339_unix(
                item.get("titleHistory")
                    .and_then(|h| h.get("lastTimePlayed"))
                    .and_then(Value::as_str),
            );

            let devices: Vec<String> = item
                .get("devices")
                .and_then(Value::as_array)
                .map(|arr| {
                    arr.iter()
                        .filter_map(Value::as_str)
                        .map(|s| s.to_string())
                        .collect()
                })
                .unwrap_or_default();

            let is_xbox_360 = devices
                .iter()
                .any(|d| d.eq_ignore_ascii_case("Xbox360") || d.eq_ignore_ascii_case("Mobile"));
            let source_version = ach.and_then(|a| a.get("sourceVersion")).and_then(|v| {
                v.as_u64()
                    .or_else(|| v.as_str().and_then(|s| s.parse::<u64>().ok()))
            });
            let is_event_based = !is_xbox_360 && source_version == Some(1);

            games.push(XboxGame {
                title_id,
                name,
                service_config_id: scid,
                display_image,
                achievements_current: current,
                achievements_total: total,
                current_gamerscore: current_gs,
                total_gamerscore: total_gs,
                last_time_played,
                devices,
                is_xbox_360,
                is_event_based,
            });
        }

        Ok(games)
    }

    pub async fn get_achievements(
        xauth: &str,
        xuid: &str,
        title_id: &str,
        prefer_360: bool,
    ) -> Result<Vec<XboxAchievement>> {
        if prefer_360 {
            let achs_360 = Self::fetch_360_achievements(xauth, xuid, title_id).await?;
            if !achs_360.is_empty() {
                return Ok(achs_360);
            }
        }

        let achs = Self::fetch_one_achievements(xauth, xuid, title_id).await?;
        if !achs.is_empty() {
            return Ok(achs);
        }

        if !prefer_360 {
            return Self::fetch_360_achievements(xauth, xuid, title_id).await;
        }

        Ok(Vec::new())
    }

    async fn fetch_one_achievements(
        xauth: &str,
        xuid: &str,
        title_id: &str,
    ) -> Result<Vec<XboxAchievement>> {
        let client = Self::build_client()?;
        let url = format!(
            "https://achievements.xboxlive.com/users/xuid({})/achievements?titleId={}&maxItems=1000",
            xuid, title_id
        );

        let resp = client
            .get(&url)
            .header("Authorization", xauth)
            .header("Accept", "application/json")
            .header("Accept-Language", "en-US")
            .header("x-xbl-contract-version", "4")
            .send()
            .await
            .context("Failed to request Xbox achievements")?;

        let status = resp.status();
        let text = resp.text().await.unwrap_or_default();
        if !status.is_success() {
            return Err(anyhow!(
                "Xbox achievements API returned {} ({})",
                status,
                text
            ));
        }

        let json: Value = serde_json::from_str(&text).context("Invalid Xbox achievements JSON")?;
        let arr = json
            .get("achievements")
            .and_then(Value::as_array)
            .cloned()
            .unwrap_or_default();

        let mut list = Vec::with_capacity(arr.len());
        for item in arr {
            let id = item
                .get("id")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            let scid = item
                .get("serviceConfigId")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            let name = item
                .get("name")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            let description = item
                .get("description")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            let locked_description = item
                .get("lockedDescription")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            let progress_state = item
                .get("progressState")
                .and_then(Value::as_str)
                .unwrap_or("NotStarted")
                .to_string();
            let achieved = progress_state == "Achieved";
            let is_secret = item
                .get("isSecret")
                .and_then(Value::as_bool)
                .unwrap_or(false);

            let icon = item
                .get("mediaAssets")
                .and_then(Value::as_array)
                .and_then(|m| m.first())
                .and_then(|m| m.get("url"))
                .and_then(Value::as_str)
                .filter(|s| !s.trim().is_empty())
                .map(Self::normalize_image_url)
                .unwrap_or_default();

            let progression = item.get("progression");
            let unlock_time = if achieved {
                Self::parse_rfc3339_unix(
                    progression
                        .and_then(|p| p.get("timeUnlocked"))
                        .and_then(Value::as_str),
                )
            } else {
                None
            };

            let is_event_based = progression
                .and_then(|p| p.get("requirements"))
                .and_then(Value::as_array)
                .and_then(|reqs| reqs.first())
                .and_then(|req| req.get("id"))
                .and_then(Value::as_str)
                .map(|req_id| !req_id.is_empty() && req_id != ZERO_UID)
                .unwrap_or(false);

            let gamerscore = item
                .get("rewards")
                .and_then(Value::as_array)
                .and_then(|rewards| {
                    rewards.iter().find(|r| {
                        r.get("type").and_then(Value::as_str) == Some("Gamerscore")
                    })
                })
                .and_then(|r| {
                    r.get("value")
                        .and_then(Value::as_str)
                        .and_then(|v| v.parse::<u32>().ok())
                        .or_else(|| r.get("value").and_then(Value::as_u64).map(|v| v as u32))
                })
                .unwrap_or(0);

            let rarity = item.get("rarity");
            let rarity_percentage = rarity
                .and_then(|r| r.get("currentPercentage"))
                .and_then(|v| {
                    v.as_f64()
                        .or_else(|| v.as_str().and_then(|s| s.parse::<f64>().ok()))
                })
                .unwrap_or(0.0);
            let rarity_category = rarity
                .and_then(|r| r.get("currentCategory"))
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();

            list.push(XboxAchievement {
                id,
                service_config_id: scid,
                name,
                description: if description.is_empty() {
                    locked_description.clone()
                } else {
                    description
                },
                locked_description,
                icon,
                progress_state,
                achieved,
                unlock_time,
                gamerscore,
                rarity_percentage,
                rarity_category,
                is_secret,
                is_event_based,
                is_unlockable: !achieved && !is_event_based,
            });
        }

        Ok(list)
    }

    async fn fetch_360_achievements(
        xauth: &str,
        xuid: &str,
        title_id: &str,
    ) -> Result<Vec<XboxAchievement>> {
        let client = Self::build_client()?;
        let url = format!(
            "https://achievements.xboxlive.com/users/xuid({})/titleachievements?titleId={}&maxItems=1000",
            xuid, title_id
        );

        let resp = client
            .get(&url)
            .header("Authorization", xauth)
            .header("Accept", "application/json")
            .header("Accept-Language", "en-US")
            .header("x-xbl-contract-version", "3")
            .send()
            .await
            .context("Failed to request Xbox 360 achievements")?;

        let status = resp.status();
        let text = resp.text().await.unwrap_or_default();
        if !status.is_success() {
            return Err(anyhow!(
                "Xbox 360 achievements API returned {} ({})",
                status,
                text
            ));
        }

        let json: Value =
            serde_json::from_str(&text).context("Invalid Xbox 360 achievements JSON")?;
        let arr = json
            .get("achievements")
            .and_then(Value::as_array)
            .cloned()
            .unwrap_or_default();

        let mut list = Vec::with_capacity(arr.len());
        for item in arr {
            let id = item
                .get("id")
                .map(|v| {
                    v.as_str()
                        .map(|s| s.to_string())
                        .unwrap_or_else(|| v.to_string())
                })
                .unwrap_or_default();
            let name = item
                .get("name")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            let description = item
                .get("description")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            let locked_description = item
                .get("lockedDescription")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            let unlock_time = Self::parse_rfc3339_unix(item.get("timeUnlocked").and_then(Value::as_str));
            let achieved = item
                .get("unlocked")
                .and_then(Value::as_bool)
                .unwrap_or_else(|| unlock_time.is_some());
            let gamerscore = item
                .get("gamerscore")
                .and_then(Value::as_u64)
                .unwrap_or(0) as u32;
            let is_secret = item
                .get("isSecret")
                .and_then(Value::as_bool)
                .unwrap_or(false);

            let rarity = item.get("rarity");
            let rarity_percentage = rarity
                .and_then(|r| r.get("currentPercentage"))
                .and_then(|v| {
                    v.as_f64()
                        .or_else(|| v.as_str().and_then(|s| s.parse::<f64>().ok()))
                })
                .unwrap_or(0.0);
            let rarity_category = rarity
                .and_then(|r| r.get("currentCategory"))
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();

            list.push(XboxAchievement {
                id,
                service_config_id: String::new(),
                name,
                description: if description.is_empty() {
                    locked_description.clone()
                } else {
                    description
                },
                locked_description,
                icon: String::new(),
                progress_state: if achieved {
                    "Achieved".to_string()
                } else {
                    "NotStarted".to_string()
                },
                achieved,
                unlock_time,
                gamerscore,
                rarity_percentage,
                rarity_category,
                is_secret,
                is_event_based: false,
                is_unlockable: false,
            });
        }

        Ok(list)
    }

    pub async fn unlock_title_based_achievements(
        xauth: &str,
        xuid: &str,
        service_config_id: &str,
        title_id: &str,
        achievement_ids: &[String],
    ) -> Result<XboxUnlockResult> {
        if service_config_id.trim().is_empty() || title_id.trim().is_empty() || xuid.trim().is_empty()
        {
            return Err(anyhow!("Missing Xbox titleId, serviceConfigId, or XUID"));
        }
        if achievement_ids.is_empty() {
            return Ok(XboxUnlockResult {
                unlocked: 0,
                skipped: 0,
                message: "No achievements selected".to_string(),
            });
        }

        let client = Self::build_client()?;
        let url = format!(
            "https://achievements.xboxlive.com/users/xuid({})/achievements/{}/update",
            xuid, service_config_id
        );

        let mut unlocked_total = 0usize;

        for chunk in achievement_ids.chunks(50) {
            let entries: Vec<Value> = chunk
                .iter()
                .map(|id| json!({ "id": id, "percentComplete": "100" }))
                .collect();

            let body = json!({
                "action": "progressUpdate",
                "titleId": title_id,
                "serviceConfigId": service_config_id,
                "userId": xuid,
                "achievements": entries
            });

            let mut use_signature = false;
            loop {
                let mut req = client
                    .post(&url)
                    .header("Authorization", xauth)
                    .header("Accept", "application/json")
                    .header("Content-Type", "application/json")
                    .header("Accept-Language", "en-US")
                    .header("x-xbl-contract-version", "2")
                    .header("User-Agent", "XboxServicesAPI/2021.10.20211005.0 c")
                    .json(&body);

                if use_signature {
                    req = req.header("Signature", XAU_FAKE_SIGNATURE);
                }

                let resp = req
                    .send()
                    .await
                    .context("Failed to send Xbox unlock request")?;
                let status = resp.status();

                if status.is_success() {
                    unlocked_total += chunk.len();
                    break;
                }

                if !use_signature && (status.as_u16() == 400 || status.as_u16() == 403) {
                    use_signature = true;
                    continue;
                }

                let err_body = resp.text().await.unwrap_or_default();
                return Err(anyhow!(
                    "Xbox unlock failed for title {} ({}): {}",
                    title_id,
                    status,
                    err_body
                ));
            }
        }

        Ok(XboxUnlockResult {
            unlocked: unlocked_total,
            skipped: 0,
            message: format!("Unlocked {} Xbox achievement(s)", unlocked_total),
        })
    }
}
