use serde::{Deserialize, Serialize};

/// Update upstream account group tag request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpdateUpstreamAccountGroupTagRequest {
    /// Color token field on update upstream account group tag request.
    #[serde(rename = "colorToken")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub color_token: Option<String>,

    /// Label i18n field on update upstream account group tag request.
    #[serde(rename = "labelI18n")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub label_i18n: Option<std::collections::HashMap<String, String>>,

    /// Sort order field on update upstream account group tag request.
    #[serde(rename = "sortOrder")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sort_order: Option<i64>,

    /// Status field on update upstream account group tag request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub status: Option<i64>,

    /// Tag code field on update upstream account group tag request.
    #[serde(rename = "tagCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tag_code: Option<String>,
}
