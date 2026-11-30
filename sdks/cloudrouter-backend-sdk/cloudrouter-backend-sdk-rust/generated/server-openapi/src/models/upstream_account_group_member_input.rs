use serde::{Deserialize, Serialize};

/// Upstream account group member input schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupMemberInput {
    /// Account id field on upstream account group member input.
    #[serde(rename = "accountId")]
    pub account_id: String,

    /// Cost multiplier override field on upstream account group member input.
    #[serde(rename = "costMultiplierOverride")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub cost_multiplier_override: Option<String>,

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
}
