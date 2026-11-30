use serde::{Deserialize, Serialize};

/// Upstream resource entitlement schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamResourceEntitlement {
    /// Grant type field on upstream resource entitlement.
    #[serde(rename = "grantType")]
    pub grant_type: String,

    /// Id field on upstream resource entitlement.
    pub id: String,

    /// Priority field on upstream resource entitlement.
    pub priority: i64,

    /// Resource code field on upstream resource entitlement.
    #[serde(rename = "resourceCode")]
    pub resource_code: String,

    /// Resource group code field on upstream resource entitlement.
    #[serde(rename = "resourceGroupCode")]
    pub resource_group_code: String,

    /// Status field on upstream resource entitlement.
    pub status: i64,
}
