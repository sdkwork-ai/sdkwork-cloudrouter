use serde::{Deserialize, Serialize};

/// Ai collection category create request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AiCollectionCategoryCreateRequest {
    /// Category code field on ai collection category create request.
    #[serde(rename = "categoryCode")]
    pub category_code: String,

    /// Collection kind field on ai collection category create request.
    #[serde(rename = "collectionKind")]
    pub collection_kind: String,

    /// Description field on ai collection category create request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,

    /// Icon ref field on ai collection category create request.
    #[serde(rename = "iconRef")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub icon_ref: Option<String>,

    /// Name field on ai collection category create request.
    pub name: String,

    /// Parent id field on ai collection category create request.
    #[serde(rename = "parentId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub parent_id: Option<String>,

    /// Sort order field on ai collection category create request.
    #[serde(rename = "sortOrder")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sort_order: Option<i64>,

    /// Status field on ai collection category create request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub status: Option<String>,
}
