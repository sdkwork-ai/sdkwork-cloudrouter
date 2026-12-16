use serde::{Deserialize, Serialize};

/// Create upstream account group tag request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct CreateUpstreamAccountGroupTagRequest {
    /// Color token field on create upstream account group tag request.
    #[serde(rename = "colorToken")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub color_token: Option<String>,

    /// Label i18n field on create upstream account group tag request.
    #[serde(rename = "labelI18n")]
    pub label_i18n: std::collections::HashMap<String, String>,

    /// Sort order field on create upstream account group tag request.
    #[serde(rename = "sortOrder")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sort_order: Option<i64>,

    /// Status field on create upstream account group tag request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub status: Option<i64>,

    /// Tag code field on create upstream account group tag request.
    #[serde(rename = "tagCode")]
    pub tag_code: String,
}
