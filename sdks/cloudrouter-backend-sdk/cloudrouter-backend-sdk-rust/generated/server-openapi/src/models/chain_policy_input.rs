use serde::{Deserialize, Serialize};

/// Chain policy input schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct ChainPolicyInput {
    /// Concurrency field on chain policy input.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub concurrency: Option<serde_json::Value>,

    /// Ip access field on chain policy input.
    #[serde(rename = "ipAccess")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub ip_access: Option<serde_json::Value>,

    /// Policy name field on chain policy input.
    #[serde(rename = "policyName")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub policy_name: Option<String>,

    /// Stages field on chain policy input.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub stages: Option<serde_json::Value>,
}
