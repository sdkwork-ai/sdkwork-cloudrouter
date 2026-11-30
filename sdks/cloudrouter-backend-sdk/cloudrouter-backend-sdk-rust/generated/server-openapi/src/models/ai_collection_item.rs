use serde::{Deserialize, Serialize};

/// Ai collection item schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AiCollectionItem {
    /// Capability icon ref field on ai collection item.
    #[serde(rename = "capabilityIconRef")]
    pub capability_icon_ref: String,

    /// Capability key field on ai collection item.
    #[serde(rename = "capabilityKey")]
    pub capability_key: String,

    /// Capability name field on ai collection item.
    #[serde(rename = "capabilityName")]
    pub capability_name: String,

    /// Capability type field on ai collection item.
    #[serde(rename = "capabilityType")]
    pub capability_type: String,

    /// Capability version field on ai collection item.
    #[serde(rename = "capabilityVersion")]
    pub capability_version: String,

    /// Collection id field on ai collection item.
    #[serde(rename = "collectionId")]
    pub collection_id: String,

    /// Config field on ai collection item.
    pub config: std::collections::HashMap<String, String>,

    /// Created at field on ai collection item.
    #[serde(rename = "createdAt")]
    pub created_at: String,

    /// Enabled field on ai collection item.
    pub enabled: bool,

    /// Id field on ai collection item.
    pub id: String,

    /// Sort order field on ai collection item.
    #[serde(rename = "sortOrder")]
    pub sort_order: i64,

    /// Updated at field on ai collection item.
    #[serde(rename = "updatedAt")]
    pub updated_at: String,
}
