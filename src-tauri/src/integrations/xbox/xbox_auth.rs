use anyhow::{anyhow, Context, Result};
use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD};
use base64::Engine;
use p256::ecdsa::signature::Signer;
use p256::ecdsa::{Signature, SigningKey};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::time::{SystemTime, UNIX_EPOCH};

use super::xbox_types::XboxAuthSession;

pub const XBOX_APP_PC_CLIENT_ID: &str = "000000004424da1f";
pub const XBOX_SCOPE: &str = "service::user.auth.xboxlive.com::MBI_SSL";
pub const OAUTH_DESKTOP_REDIRECT: &str = "https://login.live.com/oauth20_desktop.srf";
pub const OAUTH_AUTHORIZE_URL: &str = "https://login.live.com/oauth20_authorize.srf";
pub const OAUTH_TOKEN_URL: &str = "https://login.live.com/oauth20_token.srf";
pub const XBOX_LIVE_RELYING_PARTY: &str = "http://xboxlive.com";
pub const XBOX_AUTH_RELYING_PARTY: &str = "http://auth.xboxlive.com";
const DEVICE_AUTH_URL: &str = "https://device.auth.xboxlive.com/device/authenticate";
const SISU_AUTH_URL: &str = "https://sisu.xboxlive.com/authorize";

#[derive(Debug, Clone, Deserialize)]
pub struct MicrosoftOAuthToken {
    pub access_token: String,
    pub refresh_token: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
struct ProofKey {
    kty: &'static str,
    x: String,
    y: String,
    crv: &'static str,
    alg: &'static str,
    #[serde(rename = "use")]
    key_use: &'static str,
}

struct XboxRequestSigner {
    signing_key: SigningKey,
    proof_key: ProofKey,
}

impl XboxRequestSigner {
    fn new() -> Result<Self> {
        let mut rng = rand::thread_rng();
        let signing_key = SigningKey::random(&mut rng);
        let point = signing_key.verifying_key().to_encoded_point(false);
        let x = point
            .x()
            .ok_or_else(|| anyhow!("Missing ECDSA X coordinate"))?;
        let y = point
            .y()
            .ok_or_else(|| anyhow!("Missing ECDSA Y coordinate"))?;

        let proof_key = ProofKey {
            kty: "EC",
            x: URL_SAFE_NO_PAD.encode(x.as_slice()),
            y: URL_SAFE_NO_PAD.encode(y.as_slice()),
            crv: "P-256",
            alg: "ES256",
            key_use: "sig",
        };

        Ok(Self {
            signing_key,
            proof_key,
        })
    }

    fn windows_timestamp() -> u64 {
        let unix_secs = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs();
        (unix_secs + 11_644_473_600) * 10_000_000
    }

    fn sign_request(&self, uri: &str, token: &str, body: &str) -> Result<String> {
        let parsed = reqwest::Url::parse(uri).context("Invalid Xbox auth URI")?;
        let path_and_query = match parsed.query() {
            Some(q) => format!("{}?{}", parsed.path(), q),
            None => parsed.path().to_string(),
        };

        let ts = Self::windows_timestamp();
        let policy_bytes = 1i32.to_be_bytes();
        let ts_bytes = ts.to_be_bytes();

        let mut payload = Vec::with_capacity(
            4 + 1 + 8 + 1 + 4 + 1 + path_and_query.len() + 1 + token.len() + 1 + body.len() + 1,
        );
        payload.extend_from_slice(&policy_bytes);
        payload.push(0);
        payload.extend_from_slice(&ts_bytes);
        payload.push(0);
        payload.extend_from_slice(b"POST\0");
        payload.extend_from_slice(path_and_query.as_bytes());
        payload.push(0);
        payload.extend_from_slice(token.as_bytes());
        payload.push(0);
        payload.extend_from_slice(body.as_bytes());
        payload.push(0);

        let sig: Signature = self.signing_key.sign(&payload);
        let sig_bytes = sig.to_bytes();

        let mut header = Vec::with_capacity(12 + sig_bytes.len());
        header.extend_from_slice(&policy_bytes);
        header.extend_from_slice(&ts_bytes);
        header.extend_from_slice(&sig_bytes);

        Ok(STANDARD.encode(header))
    }
}

pub fn oauth_authorize_url() -> String {
    format!(
        "{}?client_id={}&scope={}&redirect_uri={}&response_type=code&response_mode=query&prompt=select_account",
        OAUTH_AUTHORIZE_URL,
        urlencoding::encode(XBOX_APP_PC_CLIENT_ID),
        urlencoding::encode(XBOX_SCOPE),
        urlencoding::encode(OAUTH_DESKTOP_REDIRECT),
    )
}

pub async fn exchange_code_for_oauth_token(code: &str) -> Result<MicrosoftOAuthToken> {
    let client = reqwest::Client::new();
    let params = [
        ("client_id", XBOX_APP_PC_CLIENT_ID),
        ("scope", XBOX_SCOPE),
        ("redirect_uri", OAUTH_DESKTOP_REDIRECT),
        ("grant_type", "authorization_code"),
        ("code", code),
    ];

    let resp = client
        .post(OAUTH_TOKEN_URL)
        .header("Accept-Language", "en-US")
        .form(&params)
        .send()
        .await
        .context("Failed to request Microsoft OAuth token")?;

    let status = resp.status();
    let text = resp.text().await.unwrap_or_default();
    if !status.is_success() {
        return Err(anyhow!(
            "Microsoft OAuth token exchange failed ({}): {}",
            status,
            text
        ));
    }

    serde_json::from_str(&text).context("Invalid Microsoft OAuth token JSON")
}

pub async fn refresh_oauth_token(refresh_token: &str) -> Result<MicrosoftOAuthToken> {
    let client = reqwest::Client::new();
    let params = [
        ("client_id", XBOX_APP_PC_CLIENT_ID),
        ("scope", XBOX_SCOPE),
        ("grant_type", "refresh_token"),
        ("refresh_token", refresh_token),
    ];

    let resp = client
        .post(OAUTH_TOKEN_URL)
        .header("Accept-Language", "en-US")
        .form(&params)
        .send()
        .await
        .context("Failed to refresh Microsoft OAuth token")?;

    let status = resp.status();
    let text = resp.text().await.unwrap_or_default();
    if !status.is_success() {
        return Err(anyhow!(
            "Microsoft OAuth refresh failed ({}): {}",
            status,
            text
        ));
    }

    serde_json::from_str(&text).context("Invalid Microsoft OAuth refresh JSON")
}

async fn send_signed_post(
    client: &reqwest::Client,
    signer: &XboxRequestSigner,
    url: &str,
    body_json: &Value,
) -> Result<Value> {
    let body_str = serde_json::to_string(body_json)?;
    let signature = signer.sign_request(url, "", &body_str)?;

    let resp = client
        .post(url)
        .header("Content-Type", "application/json")
        .header("Accept", "application/json")
        .header("x-xbl-contract-version", "1")
        .header("Signature", signature)
        .body(body_str)
        .send()
        .await
        .with_context(|| format!("Xbox auth request failed: {}", url))?;

    let status = resp.status();
    let text = resp.text().await.unwrap_or_default();
    if !status.is_success() {
        return Err(anyhow!(
            "Xbox auth endpoint {} returned {}: {}",
            url,
            status,
            text
        ));
    }

    serde_json::from_str(&text).context("Invalid Xbox auth JSON response")
}

pub async fn authenticate_xbox_sisu(
    oauth_access_token: &str,
    refresh_token: Option<String>,
) -> Result<XboxAuthSession> {
    let client = reqwest::Client::new();
    let signer = XboxRequestSigner::new()?;

    let device_id = format!("{{{}}}", uuid_v4_simple());
    let serial_number = format!("{{{}}}", uuid_v4_simple());

    let device_body = json!({
        "Properties": {
            "AuthMethod": "ProofOfPossession",
            "Id": device_id,
            "DeviceType": "Win32",
            "SerialNumber": serial_number,
            "Version": "0.0.0",
            "ProofKey": signer.proof_key
        },
        "RelyingParty": XBOX_AUTH_RELYING_PARTY,
        "TokenType": "JWT"
    });

    let device_resp = send_signed_post(&client, &signer, DEVICE_AUTH_URL, &device_body).await?;
    let device_token = device_resp
        .get("Token")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| anyhow!("Xbox device auth did not return Token"))?;

    let sisu_body = json!({
        "AccessToken": format!("t={}", oauth_access_token),
        "AppId": XBOX_APP_PC_CLIENT_ID,
        "DeviceToken": device_token,
        "Sandbox": "RETAIL",
        "UseModernGamertag": true,
        "SiteName": "user.auth.xboxlive.com",
        "RelyingParty": XBOX_LIVE_RELYING_PARTY,
        "ProofKey": signer.proof_key
    });

    let sisu_resp = send_signed_post(&client, &signer, SISU_AUTH_URL, &sisu_body).await?;
    let auth_token = sisu_resp
        .get("AuthorizationToken")
        .ok_or_else(|| anyhow!("SISU response missing AuthorizationToken"))?;

    let token = auth_token
        .get("Token")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| anyhow!("SISU AuthorizationToken missing Token"))?;

    let xui = auth_token
        .get("DisplayClaims")
        .and_then(|d| d.get("xui"))
        .and_then(Value::as_array)
        .and_then(|arr| arr.first())
        .ok_or_else(|| anyhow!("SISU AuthorizationToken missing xui claims"))?;

    let uhs = xui
        .get("uhs")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| anyhow!("SISU xui claims missing uhs"))?;
    let xuid = xui
        .get("xid")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| anyhow!("SISU xui claims missing xid"))?
        .to_string();
    let gamertag = xui
        .get("gtg")
        .and_then(Value::as_str)
        .map(|s| s.to_string());

    Ok(XboxAuthSession {
        xauth: format!("XBL3.0 x={};{}", uhs, token),
        refresh_token,
        xuid,
        gamertag,
    })
}

pub fn sanitize_xauth(raw: &str) -> String {
    let trimmed = raw.trim();
    let Some(start) = trimmed.find("XBL3.0 x=") else {
        return trimmed.to_string();
    };
    let Some(rel_semi) = trimmed[start..].find(';') else {
        return trimmed[start..].trim().to_string();
    };
    let semi = start + rel_semi;
    let mut end = semi + 1;
    for (offset, ch) in trimmed[semi + 1..].char_indices() {
        if ch.is_whitespace() || ch == '\0' {
            break;
        }
        if ch.is_ascii_alphanumeric() || matches!(ch, '-' | '_' | '.' | '=') {
            end = semi + 1 + offset + ch.len_utf8();
        } else {
            break;
        }
    }
    trimmed[start..end].to_string()
}

fn uuid_v4_simple() -> String {
    let mut bytes = [0u8; 16];
    for b in &mut bytes {
        *b = rand::random::<u8>();
    }
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    format!(
        "{:02x}{:02x}{:02x}{:02x}-{:02x}{:02x}-{:02x}{:02x}-{:02x}{:02x}-{:02x}{:02x}{:02x}{:02x}{:02x}{:02x}",
        bytes[0], bytes[1], bytes[2], bytes[3],
        bytes[4], bytes[5], bytes[6], bytes[7],
        bytes[8], bytes[9], bytes[10], bytes[11],
        bytes[12], bytes[13], bytes[14], bytes[15]
    )
}
