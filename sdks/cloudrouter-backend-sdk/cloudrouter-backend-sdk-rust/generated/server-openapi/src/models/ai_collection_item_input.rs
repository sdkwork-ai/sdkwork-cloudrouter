use serde::{Deserialize, Serialize};

/// Ai collection item input schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AiCollectionItemInput {
    /// Capability icon ref field on ai collection item input.
    #[serde(rename = "capabilityIconRef")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub capability_icon_ref: Option<String>,

    /// Capability key field on ai collection item input.
    #[serde(rename = "capabilityKey")]
    pub capability_key: String,

    /// Capability name field on ai collection item input.
    #[serde(rename = "capabilityName")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub capability_name: Option<String>,

    /// Capability type field on ai collection item input.
    #[serde(rename = "capabilityType")]
    pub capability_type: String,

    /// Capability version field on ai collection item input.
    #[serde(rename = "capabilityVersion")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub capability_version: Option<String>,

    /// Config field on ai collection item input.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub config: Option<std::collections::HashMap<String, String>>,

    /// Enabled field on ai collection item input.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub enabled: Option<bool>,

    /// Sort order field on ai collection item input.
    #[serde(rename = "sortOrder")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sort_order: Option<i64>,
}
