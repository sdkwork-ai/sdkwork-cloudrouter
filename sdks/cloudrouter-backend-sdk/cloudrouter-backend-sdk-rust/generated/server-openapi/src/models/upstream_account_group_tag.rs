use serde::{Deserialize, Serialize};

/// Upstream account group tag schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupTag {
    /// Color token field on upstream account group tag.
    #[serde(rename = "colorToken")]
    pub color_token: String,

    /// Id field on upstream account group tag.
    pub id: String,

    /// Label i18n field on upstream account group tag.
    #[serde(rename = "labelI18n")]
    pub label_i18n: String,

    /// Sort order field on upstream account group tag.
    #[serde(rename = "sortOrder")]
    pub sort_order: i64,

    /// Status field on upstream account group tag.
    pub status: i64,

    /// System field on upstream account group tag.
    pub system: bool,

    /// Tag code field on upstream account group tag.
    #[serde(rename = "tagCode")]
    pub tag_code: String,

    /// Updated at field on upstream account group tag.
    #[serde(rename = "updatedAt")]
    pub updated_at: String,

    /// Uuid field on upstream account group tag.
    pub uuid: String,

    /// Version field on upstream account group tag.
    pub version: String,
}
