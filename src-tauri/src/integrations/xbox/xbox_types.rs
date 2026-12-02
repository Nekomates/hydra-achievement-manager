use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct XboxConnectionProfile {
    pub xuid: String,
    pub gamertag: String,
    pub gamerscore: u64,
    #[serde(rename = "gamerpicUrl")]
    pub gamerpic_url: Option<String>,
    #[serde(rename = "accountTier")]
    pub account_tier: Option<String>,
    pub available: bool,
}

#[derive(Debug, Clone)]
pub struct XboxAuthSession {
    pub xauth: String,
    pub refresh_token: Option<String>,
    pub xuid: String,
    pub gamertag: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct XboxGame {
    #[serde(rename = "titleId")]
    pub title_id: String,
    pub name: String,
    #[serde(rename = "serviceConfigId")]
    pub service_config_id: String,
    #[serde(rename = "displayImage")]
    pub display_image: Option<String>,
    #[serde(rename = "achievementsCurrent")]
    pub achievements_current: u32,
    #[serde(rename = "achievementsTotal")]
    pub achievements_total: u32,
    #[serde(rename = "currentGamerscore")]
    pub current_gamerscore: u32,
    #[serde(rename = "totalGamerscore")]
    pub total_gamerscore: u32,
    #[serde(rename = "lastTimePlayed")]
    pub last_time_played: Option<i64>,
    pub devices: Vec<String>,
    #[serde(rename = "isXbox360")]
    pub is_xbox_360: bool,
    #[serde(rename = "isEventBased", default)]
    pub is_event_based: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct XboxAchievement {
    pub id: String,
    #[serde(rename = "serviceConfigId")]
    pub service_config_id: String,
    pub name: String,
    pub description: String,
    #[serde(rename = "lockedDescription")]
    pub locked_description: String,
    pub icon: String,
    #[serde(rename = "progressState")]
    pub progress_state: String,
    pub achieved: bool,
    #[serde(rename = "unlockTime")]
    pub unlock_time: Option<i64>,
    pub gamerscore: u32,
    #[serde(rename = "rarityPercentage")]
    pub rarity_percentage: f64,
    #[serde(rename = "rarityCategory")]
    pub rarity_category: String,
    #[serde(rename = "isSecret")]
    pub is_secret: bool,
    #[serde(rename = "isEventBased")]
    pub is_event_based: bool,
    #[serde(rename = "isUnlockable")]
    pub is_unlockable: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct XboxUnlockResult {
    pub unlocked: usize,
    pub skipped: usize,
    pub message: String,
}
