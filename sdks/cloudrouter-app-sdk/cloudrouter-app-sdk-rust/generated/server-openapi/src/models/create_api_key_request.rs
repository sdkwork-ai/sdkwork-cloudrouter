use serde::{Deserialize, Serialize};

/// Create api key request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct CreateApiKeyRequest {
    /// Upstream account group code authorized for this API key. Replaced by accountGroups when provided.
    #[serde(rename = "accountGroup")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub account_group: Option<String>,

    /// Route binding group codes (binding_role='route'); the first entry becomes the default group. Replaces accountGroup when provided.
    #[serde(rename = "accountGroups")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub account_groups: Option<Vec<String>>,

    /// Per-API-key call-chain policy applied at creation time.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub chain: Option<serde_json::Value>,

    /// Create this key as the default backend runtime API key.
    #[serde(rename = "defaultForRuntime")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub default_for_runtime: Option<bool>,

    /// Expiration timestamp in YYYY-MM-DDTHH:mm format, or never.
    pub expires: String,

    /// Per-bound-group routing policies. Each entry must reference a code listed in accountGroups; entries absent here default to routingStrategy price_first with weight 100.
    #[serde(rename = "groupRoutingPolicies")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub group_routing_policies: Option<Vec<serde_json::Value>>,

    /// Comma-separated IP or CIDR allowlist, or unrestricted.
    #[serde(rename = "ipLimit")]
    pub ip_limit: String,

    /// Whether the quota is unlimited.
    #[serde(rename = "isUnlimitedQuota")]
    pub is_unlimited_quota: bool,

    /// Modalities field on create api key request.
    pub modalities: Vec<String>,

    /// API key display name.
    pub name: String,

    /// Quota limit as a canonical decimal string.
    pub quota: String,
}
