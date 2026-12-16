use serde::{Deserialize, Serialize};

use crate::models::{AiCollectionCapabilityCounts, AiCollectionItem};

/// Ai collection schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AiCollection {
    /// Capability counts field on ai collection.
    #[serde(rename = "capabilityCounts")]
    pub capability_counts: AiCollectionCapabilityCounts,

    /// Category id field on ai collection.
    #[serde(rename = "categoryId")]
    pub category_id: String,

    /// Category name field on ai collection.
    #[serde(rename = "categoryName")]
    pub category_name: String,

    /// Collection key field on ai collection.
    #[serde(rename = "collectionKey")]
    pub collection_key: String,

    /// Collection kind field on ai collection.
    #[serde(rename = "collectionKind")]
    pub collection_kind: String,

    /// Catalog cover image reference resolved through SDKWork media.
    #[serde(rename = "coverRef")]
    pub cover_ref: String,

    /// Created at field on ai collection.
    #[serde(rename = "createdAt")]
    pub created_at: String,

    /// Created by field on ai collection.
    #[serde(rename = "createdBy")]
    pub created_by: String,

    /// Description field on ai collection.
    pub description: String,

    /// Featured field on ai collection.
    pub featured: bool,

    /// Icon ref field on ai collection.
    #[serde(rename = "iconRef")]
    pub icon_ref: String,

    /// Collection identifier; an int64 decimal string on the wire.
    pub id: String,

    /// Item count field on ai collection.
    #[serde(rename = "itemCount")]
    pub item_count: String,

    /// Ordered capability items of the collection.
    pub items: Vec<AiCollectionItem>,

    /// Latest release no field on ai collection.
    #[serde(rename = "latestReleaseNo")]
    pub latest_release_no: i64,

    /// Name field on ai collection.
    pub name: String,

    /// Owner user id field on ai collection.
    #[serde(rename = "ownerUserId")]
    pub owner_user_id: String,

    /// Publish status field on ai collection.
    #[serde(rename = "publishStatus")]
    pub publish_status: String,

    /// Published at field on ai collection.
    #[serde(rename = "publishedAt")]
    pub published_at: String,

    /// Ordered catalog screenshot references (App Store style).
    #[serde(rename = "screenshotRefs")]
    pub screenshot_refs: Vec<String>,

    /// Sort order field on ai collection.
    #[serde(rename = "sortOrder")]
    pub sort_order: i64,

    /// Status field on ai collection.
    pub status: String,

    /// Summary field on ai collection.
    pub summary: String,

    /// Tags field on ai collection.
    pub tags: Vec<String>,

    /// Updated at field on ai collection.
    #[serde(rename = "updatedAt")]
    pub updated_at: String,

    /// Updated by field on ai collection.
    #[serde(rename = "updatedBy")]
    pub updated_by: String,

    /// Visibility field on ai collection.
    pub visibility: String,
}
