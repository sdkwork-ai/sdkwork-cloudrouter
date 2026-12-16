use serde::{Deserialize, Serialize};

use crate::models::{AiCollectionItemInput};

/// Ai collection create request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AiCollectionCreateRequest {
    /// Category id field on ai collection create request.
    #[serde(rename = "categoryId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub category_id: Option<String>,

    /// Collection key field on ai collection create request.
    #[serde(rename = "collectionKey")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub collection_key: Option<String>,

    /// Collection kind field on ai collection create request.
    #[serde(rename = "collectionKind")]
    pub collection_kind: String,

    /// Cover ref field on ai collection create request.
    #[serde(rename = "coverRef")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub cover_ref: Option<String>,

    /// Description field on ai collection create request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,

    /// Featured field on ai collection create request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub featured: Option<bool>,

    /// Icon ref field on ai collection create request.
    #[serde(rename = "iconRef")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub icon_ref: Option<String>,

    /// Items field on ai collection create request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub items: Option<Vec<AiCollectionItemInput>>,

    /// Name field on ai collection create request.
    pub name: String,

    /// Ordered catalog screenshot references (App Store style).
    #[serde(rename = "screenshotRefs")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub screenshot_refs: Option<Vec<String>>,

    /// Sort order field on ai collection create request.
    #[serde(rename = "sortOrder")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sort_order: Option<i64>,

    /// Summary field on ai collection create request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub summary: Option<String>,

    /// Tags field on ai collection create request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tags: Option<Vec<String>>,

    /// Visibility field on ai collection create request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub visibility: Option<String>,
}
