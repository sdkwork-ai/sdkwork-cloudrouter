use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use crate::domain::{DomainError, DomainResult};
use crate::ports::{SiteSettings, SiteSettingsI18n};

pub(crate) const SITE_SETTINGS_SOURCE_TABLE: &str = "ops_site_runtime_settings";
/// Source-table marker for per-application runtime documents stored in the same
/// `ops_config_snapshot` ledger. The `appId` in the snapshot envelope identifies
/// the owning product application.
pub(crate) const APP_SETTINGS_SOURCE_TABLE: &str = "ops_app_runtime_settings";
pub(crate) const SITE_SETTINGS_AUDIT_TARGET_TYPE: i32 = 66;
pub(crate) const CONFIG_SCOPE_SITE: i32 = 40;
pub(crate) const CONFIG_TYPE_SITE_SETTINGS: i32 = SITE_SETTINGS_AUDIT_TARGET_TYPE;

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
#[serde(default)]
pub(crate) struct StoredSiteSettings {
    pub site_name: String,
    pub site_name_i18n: SiteSettingsI18n,
    pub short_name: String,
    pub short_name_i18n: SiteSettingsI18n,
    pub description: String,
    pub description_i18n: SiteSettingsI18n,
    pub logo: Value,
    pub icon: Value,
    pub favicon: Value,
    pub official_account_qr_code: Value,
    pub community_group_qr_code: Value,
    pub video_channel_qr_code: Value,
    pub douyin_qr_code: Value,
    pub official_account_qr_code_enabled: bool,
    pub community_group_qr_code_enabled: bool,
    pub video_channel_qr_code_enabled: bool,
    pub douyin_qr_code_enabled: bool,
    pub brand_color: String,
    pub accent_color: String,
    pub footer_copyright: String,
    pub footer_copyright_i18n: SiteSettingsI18n,
    pub icp_record_number: String,
    pub icp_record_url: String,
    pub police_record_number: String,
    pub police_record_url: String,
    pub seo_title: String,
    pub seo_title_i18n: SiteSettingsI18n,
    pub seo_description: String,
    pub seo_description_i18n: SiteSettingsI18n,
    pub support_url: String,
    pub docs_url: String,
    pub privacy_url: String,
    pub terms_url: String,
    pub custom_css: String,
    pub footer_brand_enabled: bool,
    pub footer_newsletter_enabled: bool,
    pub footer_product_links_enabled: bool,
    pub footer_resource_links_enabled: bool,
    pub footer_company_links_enabled: bool,
    pub footer_qr_codes_enabled: bool,
    pub footer_social_enabled: bool,
    pub footer_legal_enabled: bool,
    pub footer_social_github_enabled: bool,
    pub footer_social_github_url: String,
    pub footer_social_twitter_enabled: bool,
    pub footer_social_twitter_url: String,
    pub footer_social_linkedin_enabled: bool,
    pub footer_social_linkedin_url: String,
    pub footer_social_youtube_enabled: bool,
    pub footer_social_youtube_url: String,
    pub footer_social_weibo_enabled: bool,
    pub footer_social_weibo_url: String,
    pub footer_social_xiaohongshu_enabled: bool,
    pub footer_social_xiaohongshu_url: String,
    pub footer_social_bilibili_enabled: bool,
    pub footer_social_bilibili_url: String,
    pub footer_social_douyin_enabled: bool,
    pub footer_social_douyin_url: String,
    pub footer_social_zhihu_enabled: bool,
    pub footer_social_zhihu_url: String,
    pub footer_social_telegram_enabled: bool,
    pub footer_social_telegram_url: String,
    pub footer_social_discord_enabled: bool,
    pub footer_social_discord_url: String,
    pub footer_social_email_enabled: bool,
    pub footer_social_email_url: String,
    /// Operator-authored homepage document. Reproduced verbatim from the JSONB payload so a
    /// portal-only field never has to round-trip through a service release.
    pub homepage: Value,
    /// Operator-authored download catalog. Same verbatim treatment as `homepage`.
    pub downloads: Value,
    /// Operator-authored admin module navigation document. Same verbatim treatment as
    /// `homepage`.
    pub admin_modules: Value,
    /// Whether the client exposes the membership/token-plan commerce surface.
    pub membership_enabled: bool,
}

impl Default for StoredSiteSettings {
    fn default() -> Self {
        SiteSettings::default().into()
    }
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct StoredSiteSettingsEnvelope {
    action: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    app_id: Option<String>,
    settings: StoredSiteSettings,
}

impl From<SiteSettings> for StoredSiteSettings {
    fn from(value: SiteSettings) -> Self {
        Self {
            site_name: value.site_name,
            site_name_i18n: value.site_name_i18n,
            short_name: value.short_name,
            short_name_i18n: value.short_name_i18n,
            description: value.description,
            description_i18n: value.description_i18n,
            logo: value.logo,
            icon: value.icon,
            favicon: value.favicon,
            official_account_qr_code: value.official_account_qr_code,
            community_group_qr_code: value.community_group_qr_code,
            video_channel_qr_code: value.video_channel_qr_code,
            douyin_qr_code: value.douyin_qr_code,
            official_account_qr_code_enabled: value.official_account_qr_code_enabled,
            community_group_qr_code_enabled: value.community_group_qr_code_enabled,
            video_channel_qr_code_enabled: value.video_channel_qr_code_enabled,
            douyin_qr_code_enabled: value.douyin_qr_code_enabled,
            brand_color: value.brand_color,
            accent_color: value.accent_color,
            footer_copyright: value.footer_copyright,
            footer_copyright_i18n: value.footer_copyright_i18n,
            icp_record_number: value.icp_record_number,
            icp_record_url: value.icp_record_url,
            police_record_number: value.police_record_number,
            police_record_url: value.police_record_url,
            seo_title: value.seo_title,
            seo_title_i18n: value.seo_title_i18n,
            seo_description: value.seo_description,
            seo_description_i18n: value.seo_description_i18n,
            support_url: value.support_url,
            docs_url: value.docs_url,
            privacy_url: value.privacy_url,
            terms_url: value.terms_url,
            custom_css: value.custom_css,
            footer_brand_enabled: value.footer_brand_enabled,
            footer_newsletter_enabled: value.footer_newsletter_enabled,
            footer_product_links_enabled: value.footer_product_links_enabled,
            footer_resource_links_enabled: value.footer_resource_links_enabled,
            footer_company_links_enabled: value.footer_company_links_enabled,
            footer_qr_codes_enabled: value.footer_qr_codes_enabled,
            footer_social_enabled: value.footer_social_enabled,
            footer_legal_enabled: value.footer_legal_enabled,
            footer_social_github_enabled: value.footer_social_github_enabled,
            footer_social_github_url: value.footer_social_github_url,
            footer_social_twitter_enabled: value.footer_social_twitter_enabled,
            footer_social_twitter_url: value.footer_social_twitter_url,
            footer_social_linkedin_enabled: value.footer_social_linkedin_enabled,
            footer_social_linkedin_url: value.footer_social_linkedin_url,
            footer_social_youtube_enabled: value.footer_social_youtube_enabled,
            footer_social_youtube_url: value.footer_social_youtube_url,
            footer_social_weibo_enabled: value.footer_social_weibo_enabled,
            footer_social_weibo_url: value.footer_social_weibo_url,
            footer_social_xiaohongshu_enabled: value.footer_social_xiaohongshu_enabled,
            footer_social_xiaohongshu_url: value.footer_social_xiaohongshu_url,
            footer_social_bilibili_enabled: value.footer_social_bilibili_enabled,
            footer_social_bilibili_url: value.footer_social_bilibili_url,
            footer_social_douyin_enabled: value.footer_social_douyin_enabled,
            footer_social_douyin_url: value.footer_social_douyin_url,
            footer_social_zhihu_enabled: value.footer_social_zhihu_enabled,
            footer_social_zhihu_url: value.footer_social_zhihu_url,
            footer_social_telegram_enabled: value.footer_social_telegram_enabled,
            footer_social_telegram_url: value.footer_social_telegram_url,
            footer_social_discord_enabled: value.footer_social_discord_enabled,
            footer_social_discord_url: value.footer_social_discord_url,
            footer_social_email_enabled: value.footer_social_email_enabled,
            footer_social_email_url: value.footer_social_email_url,
            homepage: value.homepage,
            downloads: value.downloads,
            admin_modules: value.admin_modules,
            membership_enabled: value.membership_enabled,
        }
    }
}

impl From<StoredSiteSettings> for SiteSettings {
    fn from(value: StoredSiteSettings) -> Self {
        Self {
            site_name: value.site_name,
            site_name_i18n: value.site_name_i18n,
            short_name: value.short_name,
            short_name_i18n: value.short_name_i18n,
            description: value.description,
            description_i18n: value.description_i18n,
            logo: value.logo,
            icon: value.icon,
            favicon: value.favicon,
            official_account_qr_code: value.official_account_qr_code,
            community_group_qr_code: value.community_group_qr_code,
            video_channel_qr_code: value.video_channel_qr_code,
            douyin_qr_code: value.douyin_qr_code,
            official_account_qr_code_enabled: value.official_account_qr_code_enabled,
            community_group_qr_code_enabled: value.community_group_qr_code_enabled,
            video_channel_qr_code_enabled: value.video_channel_qr_code_enabled,
            douyin_qr_code_enabled: value.douyin_qr_code_enabled,
            brand_color: value.brand_color,
            accent_color: value.accent_color,
            footer_copyright: value.footer_copyright,
            footer_copyright_i18n: value.footer_copyright_i18n,
            icp_record_number: value.icp_record_number,
            icp_record_url: value.icp_record_url,
            police_record_number: value.police_record_number,
            police_record_url: value.police_record_url,
            seo_title: value.seo_title,
            seo_title_i18n: value.seo_title_i18n,
            seo_description: value.seo_description,
            seo_description_i18n: value.seo_description_i18n,
            support_url: value.support_url,
            docs_url: value.docs_url,
            privacy_url: value.privacy_url,
            terms_url: value.terms_url,
            custom_css: value.custom_css,
            footer_brand_enabled: value.footer_brand_enabled,
            footer_newsletter_enabled: value.footer_newsletter_enabled,
            footer_product_links_enabled: value.footer_product_links_enabled,
            footer_resource_links_enabled: value.footer_resource_links_enabled,
            footer_company_links_enabled: value.footer_company_links_enabled,
            footer_qr_codes_enabled: value.footer_qr_codes_enabled,
            footer_social_enabled: value.footer_social_enabled,
            footer_legal_enabled: value.footer_legal_enabled,
            footer_social_github_enabled: value.footer_social_github_enabled,
            footer_social_github_url: value.footer_social_github_url,
            footer_social_twitter_enabled: value.footer_social_twitter_enabled,
            footer_social_twitter_url: value.footer_social_twitter_url,
            footer_social_linkedin_enabled: value.footer_social_linkedin_enabled,
            footer_social_linkedin_url: value.footer_social_linkedin_url,
            footer_social_youtube_enabled: value.footer_social_youtube_enabled,
            footer_social_youtube_url: value.footer_social_youtube_url,
            footer_social_weibo_enabled: value.footer_social_weibo_enabled,
            footer_social_weibo_url: value.footer_social_weibo_url,
            footer_social_xiaohongshu_enabled: value.footer_social_xiaohongshu_enabled,
            footer_social_xiaohongshu_url: value.footer_social_xiaohongshu_url,
            footer_social_bilibili_enabled: value.footer_social_bilibili_enabled,
            footer_social_bilibili_url: value.footer_social_bilibili_url,
            footer_social_douyin_enabled: value.footer_social_douyin_enabled,
            footer_social_douyin_url: value.footer_social_douyin_url,
            footer_social_zhihu_enabled: value.footer_social_zhihu_enabled,
            footer_social_zhihu_url: value.footer_social_zhihu_url,
            footer_social_telegram_enabled: value.footer_social_telegram_enabled,
            footer_social_telegram_url: value.footer_social_telegram_url,
            footer_social_discord_enabled: value.footer_social_discord_enabled,
            footer_social_discord_url: value.footer_social_discord_url,
            footer_social_email_enabled: value.footer_social_email_enabled,
            footer_social_email_url: value.footer_social_email_url,
            homepage: normalize_stored_content_document(value.homepage),
            downloads: normalize_stored_content_document(value.downloads),
            admin_modules: normalize_stored_content_document(value.admin_modules),
            membership_enabled: value.membership_enabled,
        }
    }
}

/// Collapses "key absent" and "explicit null" onto the single empty-object spelling.
///
/// [`StoredSiteSettings`] is `#[serde(default)]`, so a row written before these fields existed
/// deserializes them as `Value::Null`; a payload written by a client that does not know about
/// them may carry `null` literally. Both mean exactly what `{}` means — nothing authored — and
/// the portal maps all three identically. Normalising on the way out keeps the response from
/// publishing a `null` where the API contract declares an object, which would otherwise force
/// every consumer to special-case a value the service itself considers empty.
fn normalize_stored_content_document(value: Value) -> Value {
    if value.is_null() {
        json!({})
    } else {
        value
    }
}

pub(crate) fn settings_payload(settings: &SiteSettings) -> DomainResult<String> {
    serde_json::to_string(&StoredSiteSettings::from(settings.clone()))
        .map_err(|error| DomainError::new(error.to_string()))
}

pub(crate) fn settings_snapshot_payload(settings: &SiteSettings) -> DomainResult<String> {
    serde_json::to_string(&StoredSiteSettingsEnvelope {
        action: Some("update_site_settings".to_owned()),
        app_id: None,
        settings: StoredSiteSettings::from(settings.clone()),
    })
    .map_err(|error| DomainError::new(error.to_string()))
}

#[allow(dead_code)]
pub(crate) fn app_settings_snapshot_payload(
    app_id: &str,
    settings: &SiteSettings,
) -> DomainResult<String> {
    serde_json::to_string(&StoredSiteSettingsEnvelope {
        action: Some("update_app_settings".to_owned()),
        app_id: Some(app_id.to_owned()),
        settings: StoredSiteSettings::from(settings.clone()),
    })
    .map_err(|error| DomainError::new(error.to_string()))
}

/// Builds the per-application snapshot as a sparse override document.
///
/// Only fields whose effective value differs from the current site document are
/// persisted. Runtime reads merge these overrides over the live `/admin/site`
/// document, so a later site-level change to a field the application did not
/// customize (name, logo, filing, section switch, …) still reaches that app.
pub(crate) fn app_settings_override_snapshot_payload(
    app_id: &str,
    settings: &SiteSettings,
    site_payload: Option<&str>,
) -> DomainResult<String> {
    let base = match site_payload {
        Some(payload) if !is_blank(Some(payload)) => settings_from_payload(payload)?,
        _ => SiteSettings::default(),
    };
    let desired_map = settings_object(StoredSiteSettings::from(settings.clone()))?;
    let base_map = settings_object(StoredSiteSettings::from(base))?;
    let overrides: serde_json::Map<String, Value> = desired_map
        .into_iter()
        .filter(|(key, value)| base_map.get(key) != Some(value))
        .collect();
    serde_json::to_string(&json!({
        "action": "update_app_settings",
        "appId": app_id,
        "settings": Value::Object(overrides),
    }))
    .map_err(|error| DomainError::new(error.to_string()))
}

use crate::infrastructure::sql::string_value::is_blank;

pub(crate) fn settings_from_payload(payload: &str) -> DomainResult<SiteSettings> {
    if is_blank(Some(payload)) {
        return Ok(SiteSettings::default());
    }
    let value = serde_json::from_str::<serde_json::Value>(payload)
        .map_err(|error| DomainError::new(error.to_string()))?;
    let settings = value.get("settings").cloned().unwrap_or(value);
    settings_from_value(settings)
}

/// Merges an application snapshot over the site snapshot before decoding.
///
/// The application document has priority, and every field it does not mention
/// (including the fields of a legacy partial snapshot) falls back to the
/// `/admin/site` value instead of jumping straight to hardcoded defaults.
pub(crate) fn merge_settings_payloads(
    site_payload: Option<&str>,
    app_payload: Option<&str>,
) -> DomainResult<SiteSettings> {
    let Some(app_payload) = app_payload.filter(|payload| !is_blank(Some(*payload))) else {
        return match site_payload {
            Some(site_payload) => settings_from_payload(site_payload),
            None => Ok(SiteSettings::default()),
        };
    };
    let mut merged = serde_json::Map::new();
    if let Some(site_payload) = site_payload {
        if let Some(site_settings) = settings_object_from_payload(site_payload)? {
            merged = site_settings;
        }
    }
    let default_settings = settings_object(StoredSiteSettings::default())?;
    if let Some(app_settings) = settings_object_from_payload(app_payload)? {
        // A legacy full snapshot carries every inherited default next to the
        // overrides; a sparse snapshot (the current write format, or a partial
        // PATCH) carries only fields the application authored. Only the legacy
        // shape needs default-value filtering, so a sparse snapshot keeps an
        // explicit value even when it happens to equal the built-in default.
        let full_snapshot =
            !default_settings.is_empty() && app_settings.len() * 2 >= default_settings.len();
        for (key, value) in app_settings {
            if value.is_null() {
                continue;
            }
            if full_snapshot && !is_effective_override(&key, &value, default_settings.get(&key)) {
                continue;
            }
            merged.insert(key, value);
        }
    }
    settings_from_value(Value::Object(merged))
}

/// Whether one application snapshot field represents an authored override.
///
/// A full snapshot written before the sparse format still carries every
/// inherited field, including empty media shells, blank strings and default
/// copy. Those do not distinguish "customized" from "inherited", so they are
/// skipped and the live `/admin/site` document (or the default) applies.
fn is_effective_override(key: &str, value: &Value, default_value: Option<&Value>) -> bool {
    if value.is_null() {
        return false;
    }
    if let Some(text) = value.as_str() {
        if text.trim().is_empty() {
            return false;
        }
        if default_value.and_then(Value::as_str) == Some(text) {
            return false;
        }
        return true;
    }
    if let Some(object) = value.as_object() {
        if object.is_empty() {
            return false;
        }
        if is_media_settings_key(key) && !media_resource_has_locator(object) {
            return false;
        }
        return true;
    }
    if let Some(array) = value.as_array() {
        return !array.is_empty();
    }
    true
}

fn is_media_settings_key(key: &str) -> bool {
    matches!(
        key,
        "logo"
            | "icon"
            | "favicon"
            | "officialAccountQrCode"
            | "communityGroupQrCode"
            | "videoChannelQrCode"
            | "douyinQrCode"
    )
}

fn media_resource_has_locator(object: &serde_json::Map<String, Value>) -> bool {
    ["id", "publicUrl", "url", "uri", "objectKey", "objectBlobId"]
        .iter()
        .any(|key| {
            object
                .get(*key)
                .and_then(Value::as_str)
                .is_some_and(|value| !value.trim().is_empty())
        })
}

fn settings_object_from_payload(
    payload: &str,
) -> DomainResult<Option<serde_json::Map<String, Value>>> {
    if is_blank(Some(payload)) {
        return Ok(None);
    }
    let value = serde_json::from_str::<serde_json::Value>(payload)
        .map_err(|error| DomainError::new(error.to_string()))?;
    let settings = value.get("settings").cloned().unwrap_or(value);
    match settings {
        Value::Object(object) => Ok(Some(object)),
        Value::Null => Ok(None),
        _ => Err(DomainError::new(
            "site settings payload must be a JSON object",
        )),
    }
}

fn settings_object(stored: StoredSiteSettings) -> DomainResult<serde_json::Map<String, Value>> {
    let value =
        serde_json::to_value(stored).map_err(|error| DomainError::new(error.to_string()))?;
    value
        .as_object()
        .cloned()
        .ok_or_else(|| DomainError::new("site settings payload must serialize as a JSON object"))
}

fn settings_from_value(settings: Value) -> DomainResult<SiteSettings> {
    let missing_short_name = settings
        .as_object()
        .map(|object| !object.contains_key("shortName"))
        .unwrap_or(false);
    let missing_seo_title = settings
        .as_object()
        .map(|object| !object.contains_key("seoTitle"))
        .unwrap_or(false);
    serde_json::from_value::<StoredSiteSettings>(settings)
        .map(|mut stored| {
            if missing_short_name {
                stored.short_name.clear();
            }
            if missing_seo_title {
                stored.seo_title.clear();
            }
            SiteSettings::from(stored).normalized()
        })
        .map_err(|error| DomainError::new(error.to_string()))
}

#[cfg(test)]
mod tests {
    use super::{
        app_settings_override_snapshot_payload, app_settings_snapshot_payload,
        merge_settings_payloads, settings_from_payload, settings_payload,
        settings_snapshot_payload,
    };
    use crate::ports::SiteSettings;

    #[test]
    fn settings_from_payload_accepts_partial_snapshot() {
        let settings = settings_from_payload(
            r##"{"action":"update_site_settings","settings":{"siteName":"Tenant Gateway","brandColor":"bad"}}"##,
        )
        .unwrap();

        assert_eq!("Tenant Gateway", settings.site_name);
        assert_eq!("Tenant Gateway", settings.short_name);
        assert_eq!("#0f172a", settings.brand_color);
        assert_eq!("Tenant Gateway", settings.seo_title);
    }

    #[test]
    fn settings_payload_round_trips_compliance_filings() {
        let settings = SiteSettings {
            site_name: "Tenant Gateway".to_owned(),
            icp_record_number: "京ICP备2026000000号-1".to_owned(),
            icp_record_url: "https://beian.miit.gov.cn/".to_owned(),
            police_record_number: "京公网安备11010502000000号".to_owned(),
            police_record_url:
                "https://www.beian.gov.cn/portal/registerSystemInfo?recordcode=11010502000000"
                    .to_owned(),
            ..SiteSettings::default()
        };

        let payload = settings_payload(&settings).unwrap();
        let snapshot_payload = settings_snapshot_payload(&settings).unwrap();

        for decoded in [
            settings_from_payload(&payload).unwrap(),
            settings_from_payload(&snapshot_payload).unwrap(),
        ] {
            assert_eq!("京ICP备2026000000号-1", decoded.icp_record_number);
            assert_eq!("https://beian.miit.gov.cn/", decoded.icp_record_url);
            assert_eq!("京公网安备11010502000000号", decoded.police_record_number);
            assert_eq!(
                "https://www.beian.gov.cn/portal/registerSystemInfo?recordcode=11010502000000",
                decoded.police_record_url
            );
        }
    }

    #[test]
    fn settings_payload_round_trips_qr_codes() {
        let settings = SiteSettings {
            official_account_qr_code: serde_json::json!({
                "kind": "image",
                "source": "external_url",
                "publicUrl": "https://example.com/official-account-qr.png"
            }),
            community_group_qr_code: serde_json::json!({
                "kind": "image",
                "source": "external_url",
                "publicUrl": "https://example.com/community-group-qr.png"
            }),
            ..SiteSettings::default()
        };

        let payload = settings_payload(&settings).unwrap();
        let snapshot_payload = settings_snapshot_payload(&settings).unwrap();

        for decoded in [
            settings_from_payload(&payload).unwrap(),
            settings_from_payload(&snapshot_payload).unwrap(),
        ] {
            assert_eq!(
                "https://example.com/official-account-qr.png",
                decoded
                    .official_account_qr_code
                    .get("publicUrl")
                    .and_then(serde_json::Value::as_str)
                    .unwrap_or_default()
            );
            assert_eq!(
                "https://example.com/community-group-qr.png",
                decoded
                    .community_group_qr_code
                    .get("publicUrl")
                    .and_then(serde_json::Value::as_str)
                    .unwrap_or_default()
            );
        }
    }

    /// Every channel carries its own image *and* its own visibility switch, and both have to
    /// survive the round trip. A switch that only lives in the request DTO would make the
    /// admin toggle look like it saved while the footer kept rendering the channel.
    #[test]
    fn settings_payload_round_trips_every_qr_channel_and_switch() {
        let settings = SiteSettings {
            official_account_qr_code: serde_json::json!({
                "kind": "image",
                "source": "external_url",
                "publicUrl": "https://example.com/official.png"
            }),
            community_group_qr_code: serde_json::json!({
                "kind": "image",
                "source": "external_url",
                "publicUrl": "https://example.com/community.png"
            }),
            video_channel_qr_code: serde_json::json!({
                "kind": "image",
                "source": "external_url",
                "publicUrl": "https://example.com/video.png"
            }),
            douyin_qr_code: serde_json::json!({
                "kind": "image",
                "source": "external_url",
                "publicUrl": "https://example.com/douyin.png"
            }),
            official_account_qr_code_enabled: true,
            community_group_qr_code_enabled: false,
            video_channel_qr_code_enabled: true,
            douyin_qr_code_enabled: false,
            ..SiteSettings::default()
        };

        let payload = settings_payload(&settings).unwrap();
        let snapshot_payload = settings_snapshot_payload(&settings).unwrap();

        for decoded in [
            settings_from_payload(&payload).unwrap(),
            settings_from_payload(&snapshot_payload).unwrap(),
        ] {
            let public_url = |value: &serde_json::Value| {
                value
                    .get("publicUrl")
                    .and_then(serde_json::Value::as_str)
                    .unwrap_or_default()
                    .to_owned()
            };
            assert_eq!(
                "https://example.com/official.png",
                public_url(&decoded.official_account_qr_code)
            );
            assert_eq!(
                "https://example.com/community.png",
                public_url(&decoded.community_group_qr_code)
            );
            assert_eq!(
                "https://example.com/video.png",
                public_url(&decoded.video_channel_qr_code)
            );
            assert_eq!(
                "https://example.com/douyin.png",
                public_url(&decoded.douyin_qr_code)
            );
            // An explicit `false` must survive as `false`; falling back to the default would
            // quietly re-show a channel the operator had hidden.
            assert!(decoded.official_account_qr_code_enabled);
            assert!(!decoded.community_group_qr_code_enabled);
            assert!(decoded.video_channel_qr_code_enabled);
            assert!(!decoded.douyin_qr_code_enabled);
        }
    }

    #[test]
    fn settings_payload_round_trips_the_download_catalog_verbatim() {
        // Includes the two shapes that used to be lost on the read path: a signed CDN URL with a
        // query string, and an explicitly disabled action next to an enabled one. The landing page
        // decides availability from these exact fields, so a dropped `?` or an inverted `disabled`
        // turns a configured installer back into "coming soon".
        let downloads = serde_json::json!({
            "schemaVersion": "2026-05-18.sdkwork-download-catalog.v1",
            "product": { "id": "sdkwork-cloudrouter", "name": "SdkWork CloudRouter", "version": "1.0.0" },
            "cards": [{
                "id": "cloud-router-desktop",
                "title": "Desktop",
                "description": "For developers.",
                "kind": "desktop",
                "primaryActionStrategy": "detected-platform",
                "actions": [{
                    "id": "desktop-windows-x64",
                    "label": "Windows x64",
                    "href": "https://cdn.example.test/cloudrouter.msi?X-Amz-Signature=abc#sha256",
                    "platform": "windows",
                    "architecture": "x64",
                    "disabled": false
                }, {
                    "id": "desktop-windows-arm64",
                    "label": "Windows arm64",
                    "href": "",
                    "platform": "windows",
                    "architecture": "arm64",
                    "disabled": true
                }]
            }]
        });
        let settings = SiteSettings {
            downloads: downloads.clone(),
            ..SiteSettings::default()
        };

        for decoded in [
            settings_from_payload(&settings_payload(&settings).unwrap()).unwrap(),
            settings_from_payload(&settings_snapshot_payload(&settings).unwrap()).unwrap(),
        ] {
            assert_eq!(downloads, decoded.downloads);
        }
    }

    #[test]
    fn settings_payload_round_trips_admin_module_navigation() {
        let settings = SiteSettings {
            admin_modules: serde_json::json!({
                "version": 1,
                "modules": [
                    { "id": "home", "enabled": true, "visible": true },
                    { "id": "operations", "enabled": true, "visible": false }
                ]
            }),
            ..SiteSettings::default()
        };

        for decoded in [
            settings_from_payload(&settings_payload(&settings).unwrap()).unwrap(),
            settings_from_payload(&settings_snapshot_payload(&settings).unwrap()).unwrap(),
        ] {
            assert_eq!(Some(1), decoded.admin_modules["version"].as_i64());
            assert_eq!(
                Some("home"),
                decoded.admin_modules["modules"][0]["id"].as_str()
            );
            assert_eq!(
                Some(false),
                decoded.admin_modules["modules"][1]["visible"].as_bool()
            );
        }
    }

    #[test]
    fn settings_payload_round_trips_membership_visibility_and_backfills_legacy_true() {
        let settings = SiteSettings {
            membership_enabled: false,
            ..SiteSettings::default()
        };

        for decoded in [
            settings_from_payload(&settings_payload(&settings).unwrap()).unwrap(),
            settings_from_payload(&settings_snapshot_payload(&settings).unwrap()).unwrap(),
        ] {
            assert!(!decoded.membership_enabled);
        }

        let legacy = settings_from_payload(
            r##"{"action":"update_site_settings","settings":{"siteName":"Tenant Gateway"}}"##,
        )
        .unwrap();
        assert!(legacy.membership_enabled);
    }

    #[test]
    fn app_settings_snapshot_carries_the_owning_application_id() {
        let settings = SiteSettings {
            membership_enabled: false,
            ..SiteSettings::default()
        };
        let payload = app_settings_snapshot_payload("sdkwork-birdcoder", &settings).unwrap();
        let raw = serde_json::from_str::<serde_json::Value>(&payload).unwrap();
        assert_eq!(Some("sdkwork-birdcoder"), raw["appId"].as_str());
        assert_eq!(Some("update_app_settings"), raw["action"].as_str());
        assert!(!settings_from_payload(&payload).unwrap().membership_enabled);
    }

    /// A payload from before the admin module manager existed must read back as "no authored
    /// document", not as `null` (which would make a JSON-typed consumer branch unnecessarily).
    #[test]
    fn settings_from_payload_defaults_admin_modules_to_an_empty_object() {
        let settings = settings_from_payload(
            r##"{"action":"update_site_settings","settings":{"siteName":"Tenant Gateway"}}"##,
        )
        .unwrap();

        assert_eq!(serde_json::json!({}), settings.admin_modules);
    }

    /// A snapshot written before the footer became composable mentions neither the section
    /// switches nor the follow-us links. Decoding it must reproduce the footer those
    /// deployments already render, not an empty one.
    #[test]
    fn settings_from_payload_backfills_footer_defaults_for_legacy_snapshots() {
        let settings = settings_from_payload(
            r##"{"action":"update_site_settings","settings":{"siteName":"Tenant Gateway"}}"##,
        )
        .unwrap();

        for (label, enabled) in [
            ("brand", settings.footer_brand_enabled),
            ("newsletter", settings.footer_newsletter_enabled),
            ("productLinks", settings.footer_product_links_enabled),
            ("resourceLinks", settings.footer_resource_links_enabled),
            ("companyLinks", settings.footer_company_links_enabled),
            ("qrCodes", settings.footer_qr_codes_enabled),
            ("social", settings.footer_social_enabled),
            ("legal", settings.footer_legal_enabled),
        ] {
            assert!(enabled, "footer section {label} must default to visible");
        }

        for (label, enabled) in [
            ("officialAccount", settings.official_account_qr_code_enabled),
            ("communityGroup", settings.community_group_qr_code_enabled),
            ("videoChannel", settings.video_channel_qr_code_enabled),
            ("douyin", settings.douyin_qr_code_enabled),
        ] {
            assert!(enabled, "QR channel {label} must default to visible");
        }

        // The four links the footer hardcoded before the registry existed.
        assert!(settings.footer_social_github_enabled);
        assert_eq!(
            "https://github.com/sdkwork-ai",
            settings.footer_social_github_url
        );
        assert!(settings.footer_social_twitter_enabled);
        assert_eq!("https://twitter.com", settings.footer_social_twitter_url);
        assert!(settings.footer_social_linkedin_enabled);
        assert_eq!("https://linkedin.com", settings.footer_social_linkedin_url);
        assert!(settings.footer_social_email_enabled);
        assert_eq!(
            "mailto:contact@sdkwork.com",
            settings.footer_social_email_url
        );

        // And the platforms nobody was showing must stay off.
        for (label, enabled) in [
            ("youtube", settings.footer_social_youtube_enabled),
            ("weibo", settings.footer_social_weibo_enabled),
            ("xiaohongshu", settings.footer_social_xiaohongshu_enabled),
            ("bilibili", settings.footer_social_bilibili_enabled),
            ("douyin", settings.footer_social_douyin_enabled),
            ("zhihu", settings.footer_social_zhihu_enabled),
            ("telegram", settings.footer_social_telegram_enabled),
            ("discord", settings.footer_social_discord_enabled),
        ] {
            assert!(!enabled, "social platform {label} must default to hidden");
        }
    }

    /// Every translated copy field has to survive the JSONB round trip.
    ///
    /// The settings snapshot is the only home these maps have, so a field that is read back but
    /// never serialized — or serialized under a different name — would leave the admin page
    /// showing an empty translation for copy the reader still sees in that language.
    #[test]
    fn settings_payload_round_trips_every_translated_copy_field() {
        let settings = SiteSettings {
            site_name_i18n: [("zh-CN".to_owned(), "云路由".to_owned())]
                .into_iter()
                .collect(),
            short_name_i18n: [("zh-CN".to_owned(), "云路由".to_owned())]
                .into_iter()
                .collect(),
            description_i18n: [("ja-JP".to_owned(), "統合 AI ゲートウェイ".to_owned())]
                .into_iter()
                .collect(),
            seo_title_i18n: [("zh-CN".to_owned(), "云路由 · 统一 AI 网关".to_owned())]
                .into_iter()
                .collect(),
            seo_description_i18n: [("de-DE".to_owned(), "Einheitliches KI-Gateway".to_owned())]
                .into_iter()
                .collect(),
            footer_copyright_i18n: [("zh-CN".to_owned(), "云路由 版权所有".to_owned())]
                .into_iter()
                .collect(),
            ..SiteSettings::default()
        };

        let payload = settings_payload(&settings).unwrap();
        let snapshot_payload = settings_snapshot_payload(&settings).unwrap();

        for decoded in [
            settings_from_payload(&payload).unwrap(),
            settings_from_payload(&snapshot_payload).unwrap(),
        ] {
            let read = |map: &crate::ports::SiteSettingsI18n, tag: &str| {
                map.get(tag).cloned().unwrap_or_default()
            };
            assert_eq!("云路由", read(&decoded.site_name_i18n, "zh-CN"));
            assert_eq!("云路由", read(&decoded.short_name_i18n, "zh-CN"));
            assert_eq!(
                "統合 AI ゲートウェイ",
                read(&decoded.description_i18n, "ja-JP")
            );
            assert_eq!(
                "云路由 · 统一 AI 网关",
                read(&decoded.seo_title_i18n, "zh-CN")
            );
            assert_eq!(
                "Einheitliches KI-Gateway",
                read(&decoded.seo_description_i18n, "de-DE")
            );
            assert_eq!(
                "云路由 版权所有",
                read(&decoded.footer_copyright_i18n, "zh-CN")
            );
            // A language that was never translated stays absent rather than becoming an empty
            // string, which is what keeps the reader on the base copy.
            assert!(!decoded.site_name_i18n.contains_key("fr-FR"));
        }
    }

    /// A snapshot written by a build that predates the override maps, or hand-edited in the
    /// database, must decode to the base copy rather than to a broken payload.
    #[test]
    fn settings_from_payload_drops_unusable_override_entries() {
        let settings = settings_from_payload(
            r##"{"action":"update_site_settings","settings":{"siteName":"Cloud Router",
                "siteNameI18n":{"zh-CN":"云路由","zh-HK":"雲路由","en":"Cloud Router","fr-FR":"   "}}}"##,
        )
        .unwrap();

        assert_eq!(
            Some("云路由"),
            settings.site_name_i18n.get("zh-CN").map(String::as_str)
        );
        // An alias (`zh-HK`, `en`) would have silently overwritten another language's copy, and a
        // blank value is the same state as "no override".
        assert_eq!(1, settings.site_name_i18n.len());
    }

    /// A payload with no override keys at all — every snapshot in the field today — has to decode
    /// to empty maps, so the reader falls back to the single authored string.
    #[test]
    fn settings_from_payload_defaults_override_maps_to_empty() {
        let settings = settings_from_payload(
            r##"{"action":"update_site_settings","settings":{"siteName":"Tenant Gateway"}}"##,
        )
        .unwrap();

        for (label, map) in [
            ("siteNameI18n", &settings.site_name_i18n),
            ("shortNameI18n", &settings.short_name_i18n),
            ("descriptionI18n", &settings.description_i18n),
            ("seoTitleI18n", &settings.seo_title_i18n),
            ("seoDescriptionI18n", &settings.seo_description_i18n),
            ("footerCopyrightI18n", &settings.footer_copyright_i18n),
        ] {
            assert!(map.is_empty(), "{label} must default to an empty map");
        }
    }

    #[test]
    fn merge_settings_payloads_prefers_app_fields_and_falls_back_to_site_fields() {
        let site_payload = r##"{"action":"update_site_settings","settings":{
            "siteName":"Site Name",
            "shortName":"Site",
            "logo":{"kind":"image","source":"external_url","publicUrl":"https://cdn.example.test/site-logo.png"},
            "icpRecordNumber":"Site-ICP",
            "icpRecordUrl":"https://beian.example.test/site"
        }}"##;
        let app_payload = r##"{"action":"update_app_settings","appId":"sdkwork-cloudrouter","settings":{
            "siteName":"App Name",
            "logo":{"kind":"image","source":"external_url","publicUrl":"https://cdn.example.test/app-logo.png"}
        }}"##;

        let merged = merge_settings_payloads(Some(site_payload), Some(app_payload)).unwrap();

        assert_eq!("App Name", merged.site_name);
        assert_eq!(
            "https://cdn.example.test/app-logo.png",
            merged.logo["publicUrl"].as_str().unwrap_or_default()
        );
        assert_eq!("Site-ICP", merged.icp_record_number);
        assert_eq!("https://beian.example.test/site", merged.icp_record_url);
        assert_eq!("App Name", merged.seo_title);
    }

    #[test]
    fn legacy_full_app_snapshot_falls_back_to_live_site_fields_for_inherited_defaults() {
        let site_settings = SiteSettings {
            site_name: "Site Name".to_owned(),
            logo: serde_json::json!({
                "kind": "image",
                "source": "external_url",
                "publicUrl": "https://cdn.example.test/site-logo.png"
            }),
            icp_record_number: "Site-ICP".to_owned(),
            ..SiteSettings::default()
        };
        let site_payload = settings_snapshot_payload(&site_settings).unwrap();
        let mut legacy_app = SiteSettings {
            site_name: "App Name".to_owned(),
            ..SiteSettings::default()
        };
        legacy_app.icp_record_number = SiteSettings::default().icp_record_number;
        let app_payload =
            app_settings_snapshot_payload("sdkwork-cloudrouter", &legacy_app).unwrap();

        let merged =
            merge_settings_payloads(Some(site_payload.as_str()), Some(app_payload.as_str()))
                .unwrap();

        assert_eq!("App Name", merged.site_name);
        assert_eq!(
            "https://cdn.example.test/site-logo.png",
            merged.logo["publicUrl"].as_str().unwrap_or_default()
        );
        assert_eq!("Site-ICP", merged.icp_record_number);
    }

    #[test]
    fn app_override_snapshot_payload_persists_only_changed_fields() {
        let site_payload = settings_snapshot_payload(&SiteSettings {
            site_name: "Site Name".to_owned(),
            ..SiteSettings::default()
        })
        .unwrap();
        let desired = SiteSettings {
            site_name: "App Name".to_owned(),
            ..settings_from_payload(&site_payload).unwrap()
        };

        let override_payload = app_settings_override_snapshot_payload(
            "sdkwork-cloudrouter",
            &desired,
            Some(&site_payload),
        )
        .unwrap();
        let raw = serde_json::from_str::<serde_json::Value>(&override_payload).unwrap();
        assert_eq!(Some("sdkwork-cloudrouter"), raw["appId"].as_str());
        assert_eq!(Some("App Name"), raw["settings"]["siteName"].as_str());
        assert!(
            raw["settings"].get("icpRecordNumber").is_none(),
            "inherited filing fields must not be frozen into the app override"
        );

        let merged =
            merge_settings_payloads(Some(site_payload.as_str()), Some(override_payload.as_str()))
                .unwrap();
        assert_eq!("App Name", merged.site_name);
        assert_eq!(
            SiteSettings::default().icp_record_number,
            merged.icp_record_number
        );
    }
}
