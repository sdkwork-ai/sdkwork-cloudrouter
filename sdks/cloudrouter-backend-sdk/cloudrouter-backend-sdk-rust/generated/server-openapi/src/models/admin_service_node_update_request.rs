use serde::{Deserialize, Serialize};

/// AdminServiceNodeUpdateRequest contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminServiceNodeUpdateRequest {
    /// Primary public HTTP(S) API base URL.
    #[serde(rename = "baseUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub base_url: Option<String>,

    /// Deployment topology used to expose this API ingress.
    #[serde(rename = "deploymentProfile")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub deployment_profile: Option<String>,

    /// Legacy primary domain alias retained for backward compatibility.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub domain: Option<String>,

    /// Public domain aliases served by this deployment node.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub domains: Option<Vec<String>>,

    /// ip field on AdminServiceNodeUpdateRequest.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub ip: Option<String>,

    /// name field on AdminServiceNodeUpdateRequest.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,

    /// remark field on AdminServiceNodeUpdateRequest.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub remark: Option<String>,
}
