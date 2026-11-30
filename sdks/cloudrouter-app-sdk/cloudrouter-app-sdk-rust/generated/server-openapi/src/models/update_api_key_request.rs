use serde::{Deserialize, Serialize};

/// Update api key request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpdateApiKeyRequest {
    /// Upstream account group code to bind to this key.
    #[serde(rename = "accountGroup")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub account_group: Option<String>,

    /// Route binding group codes; Some replaces all route bindings (first entry becomes the default group). Replaces accountGroup when provided.
    #[serde(rename = "accountGroups")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub account_groups: Option<Vec<String>>,

    /// Per-API-key call-chain policy (concurrency limits, IP allow/deny lists, stage switches). Some upserts the key's chain policy; omitted leaves it unchanged.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub chain: Option<serde_json::Value>,

    /// Marks this API key as the default backend runtime API key for Playground and app runtime calls.
    #[serde(rename = "defaultForRuntime")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub default_for_runtime: Option<bool>,

    /// Expiration timestamp in YYYY-MM-DDTHH:mm format, or never.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub expires: Option<String>,

    /// Per-bound-group routing policies. Each entry must reference a code listed in accountGroups; entries absent here default to routingStrategy price_first with weight 100.
    #[serde(rename = "groupRoutingPolicies")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub group_routing_policies: Option<Vec<serde_json::Value>>,

    /// Comma-separated IP or CIDR allowlist, or unrestricted.
    #[serde(rename = "ipLimit")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub ip_limit: Option<String>,

    /// Whether the quota is unlimited.
    #[serde(rename = "isUnlimitedQuota")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub is_unlimited_quota: Option<bool>,

    /// Modalities field on update api key request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub modalities: Option<Vec<String>>,

    /// API key display name.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,

    /// Optional quota limit as a canonical decimal string.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub quota: Option<String>,
}
