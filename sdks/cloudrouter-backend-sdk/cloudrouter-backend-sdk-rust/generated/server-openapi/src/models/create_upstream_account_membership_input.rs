use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccountGroupModelListEntry};

/// Create upstream account membership input schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct CreateUpstreamAccountMembershipInput {
    /// Enabled field on create upstream account membership input.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub enabled: Option<bool>,

    /// Group id field on create upstream account membership input.
    #[serde(rename = "groupId")]
    pub group_id: String,

    /// Priority field on create upstream account membership input.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub priority: Option<i64>,

    /// Routing weight field on create upstream account membership input.
    #[serde(rename = "routingWeight")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub routing_weight: Option<i64>,

    /// Supported models field on create upstream account membership input.
    #[serde(rename = "supportedModels")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub supported_models: Option<Vec<UpstreamAccountGroupModelListEntry>>,
}
