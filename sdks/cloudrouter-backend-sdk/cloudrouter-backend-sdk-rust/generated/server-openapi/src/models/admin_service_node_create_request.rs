use serde::{Deserialize, Serialize};

/// AdminServiceNodeCreateRequest contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminServiceNodeCreateRequest {
    /// Primary public HTTP(S) API base URL, including the API path prefix.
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

    /// Optional node IP address; cloud gateway deployments may omit it.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub ip: Option<String>,

    /// name field on AdminServiceNodeCreateRequest.
    pub name: String,

    /// remark field on AdminServiceNodeCreateRequest.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub remark: Option<String>,

    /// status field on AdminServiceNodeCreateRequest.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub status: Option<String>,
}
