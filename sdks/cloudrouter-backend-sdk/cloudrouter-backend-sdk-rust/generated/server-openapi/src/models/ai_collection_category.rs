use serde::{Deserialize, Serialize};

/// Ai collection category schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AiCollectionCategory {
    /// Category code field on ai collection category.
    #[serde(rename = "categoryCode")]
    pub category_code: String,

    /// Number of collections filed under this category in the workspace.
    #[serde(rename = "collectionCount")]
    pub collection_count: String,

    /// Collection kind field on ai collection category.
    #[serde(rename = "collectionKind")]
    pub collection_kind: String,

    /// Created at field on ai collection category.
    #[serde(rename = "createdAt")]
    pub created_at: String,

    /// Description field on ai collection category.
    pub description: String,

    /// Icon ref field on ai collection category.
    #[serde(rename = "iconRef")]
    pub icon_ref: String,

    /// Category identifier; an int64 decimal string on the wire.
    pub id: String,

    /// True for the built-in category set created by the initialize command; system categories cannot be renamed or deleted.
    #[serde(rename = "isSystem")]
    pub is_system: bool,

    /// Name field on ai collection category.
    pub name: String,

    /// Parent id field on ai collection category.
    #[serde(rename = "parentId")]
    pub parent_id: String,

    /// Sort order field on ai collection category.
    #[serde(rename = "sortOrder")]
    pub sort_order: i64,

    /// Status field on ai collection category.
    pub status: String,

    /// Updated at field on ai collection category.
    #[serde(rename = "updatedAt")]
    pub updated_at: String,
}
