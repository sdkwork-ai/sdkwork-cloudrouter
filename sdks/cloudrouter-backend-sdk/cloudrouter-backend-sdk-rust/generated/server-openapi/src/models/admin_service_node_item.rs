use serde::{Deserialize, Serialize};

/// AdminServiceNodeItem contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminServiceNodeItem {
    /// Primary public HTTP(S) API base URL.
    #[serde(rename = "baseUrl")]
    pub base_url: String,

    /// Deployment topology used to expose this API ingress.
    #[serde(rename = "deploymentProfile")]
    pub deployment_profile: String,

    /// Compatibility mirror of the first configured domain.
    pub domain: String,

    /// Normalized public domain aliases served by this node.
    pub domains: Vec<String>,

    /// healthStatus field on AdminServiceNodeItem.
    #[serde(rename = "healthStatus")]
    pub health_status: String,

    /// id field on AdminServiceNodeItem.
    pub id: String,

    /// ip field on AdminServiceNodeItem.
    pub ip: String,

    /// name field on AdminServiceNodeItem.
    pub name: String,

    /// remark field on AdminServiceNodeItem.
    pub remark: String,

    /// status field on AdminServiceNodeItem.
    pub status: String,

    /// updatedAt field on AdminServiceNodeItem.
    #[serde(rename = "updatedAt")]
    pub updated_at: String,
}
