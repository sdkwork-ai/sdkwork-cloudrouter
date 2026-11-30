use serde::{Deserialize, Serialize};

/// Upstream account group member schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupMember {
    /// Account code field on upstream account group member.
    #[serde(rename = "accountCode")]
    pub account_code: String,

    /// Account id field on upstream account group member.
    #[serde(rename = "accountId")]
    pub account_id: String,

    /// Account name field on upstream account group member.
    #[serde(rename = "accountName")]
    pub account_name: String,

    /// Cost multiplier override field on upstream account group member.
    #[serde(rename = "costMultiplierOverride")]
    pub cost_multiplier_override: String,

    /// Enabled field on upstream account group member.
    pub enabled: bool,

    /// Id field on upstream account group member.
    pub id: String,

    /// Priority field on upstream account group member.
    pub priority: i64,

    /// Routing weight field on upstream account group member.
    #[serde(rename = "routingWeight")]
    pub routing_weight: i64,

    /// Status field on upstream account group member.
    pub status: i64,
}
