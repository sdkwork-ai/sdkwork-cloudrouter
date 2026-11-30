use serde::{Deserialize, Serialize};

/// Upstream resource entitlement input schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamResourceEntitlementInput {
    /// Grant type field on upstream resource entitlement input.
    #[serde(rename = "grantType")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub grant_type: Option<String>,

    /// Priority field on upstream resource entitlement input.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub priority: Option<i64>,

    /// Resource code field on upstream resource entitlement input.
    #[serde(rename = "resourceCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub resource_code: Option<String>,

    /// Resource group code field on upstream resource entitlement input.
    #[serde(rename = "resourceGroupCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub resource_group_code: Option<String>,

    /// Status field on upstream resource entitlement input.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub status: Option<i64>,
}
