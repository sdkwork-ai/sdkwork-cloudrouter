use serde::{Deserialize, Serialize};

/// Register an instance.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminRegistryRegisterRequest {
    /// Base URL.
    pub endpoint: String,

    /// Instance.
    #[serde(rename = "instanceId")]
    pub instance_id: String,

    /// Lease TTL seconds.
    #[serde(rename = "leaseTtlSeconds")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub lease_ttl_seconds: Option<i64>,

    /// Metadata.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub metadata: Option<std::collections::HashMap<String, String>>,

    /// Priority.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub priority: Option<i64>,

    /// Region.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub region: Option<String>,

    /// Service.
    #[serde(rename = "serviceName")]
    pub service_name: String,

    /// Version.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub version: Option<String>,

    /// Weight.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub weight: Option<i64>,

    /// Zone.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub zone: Option<String>,
}
