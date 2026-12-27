use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccountGroupModelListEntry};

/// Upstream account group member input schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupMemberInput {
    /// Account id field on upstream account group member input.
    #[serde(rename = "accountId")]
    pub account_id: String,

    /// Enabled field on upstream account group member input.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub enabled: Option<bool>,

    /// Priority field on upstream account group member input.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub priority: Option<i64>,

    /// Routing weight field on upstream account group member input.
    #[serde(rename = "routingWeight")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub routing_weight: Option<i64>,

    /// Status field on upstream account group member input.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub status: Option<i64>,

    /// Per-membership supported model lists. Same shape as the group declaration: an entry with an empty models array supports every model of that vendor, and an empty array (or omitted field) means the membership is not configured and the group declaration stays the fallback.
    #[serde(rename = "supportedModels")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub supported_models: Option<Vec<UpstreamAccountGroupModelListEntry>>,
}
