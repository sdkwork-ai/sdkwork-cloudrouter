use serde::{Deserialize, Serialize};

/// Ai collection update request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AiCollectionUpdateRequest {
    /// Category id field on ai collection update request.
    #[serde(rename = "categoryId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub category_id: Option<String>,

    /// Cover ref field on ai collection update request.
    #[serde(rename = "coverRef")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub cover_ref: Option<String>,

    /// Description field on ai collection update request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,

    /// Featured field on ai collection update request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub featured: Option<bool>,

    /// Icon ref field on ai collection update request.
    #[serde(rename = "iconRef")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub icon_ref: Option<String>,

    /// Name field on ai collection update request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,

    /// Full replacement list of ordered catalog screenshot references.
    #[serde(rename = "screenshotRefs")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub screenshot_refs: Option<Vec<String>>,

    /// Sort order field on ai collection update request.
    #[serde(rename = "sortOrder")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sort_order: Option<i64>,

    /// Status field on ai collection update request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub status: Option<String>,

    /// Summary field on ai collection update request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub summary: Option<String>,

    /// Tags field on ai collection update request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tags: Option<Vec<String>>,

    /// Visibility field on ai collection update request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub visibility: Option<String>,
}
