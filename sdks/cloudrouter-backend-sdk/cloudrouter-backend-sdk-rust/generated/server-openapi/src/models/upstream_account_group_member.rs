use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccountGroupModelListEntry};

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

    /// Per-membership supported model lists. Same shape as the group declaration: an entry with an empty models array supports every model of that vendor, and an empty array (the default) means the membership is not configured and the group declaration stays the fallback. When configured it overrides the group list for this account in this group.
    #[serde(rename = "supportedModels")]
    pub supported_models: Vec<UpstreamAccountGroupModelListEntry>,
}
