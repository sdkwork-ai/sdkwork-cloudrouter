use serde::{Deserialize, Serialize};

/// Registration result.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminRegistryRegistration {
    /// Base URL.
    pub endpoint: String,

    /// Expiry ms.
    #[serde(rename = "expiresAtMs")]
    pub expires_at_ms: i64,

    /// Instance.
    #[serde(rename = "instanceId")]
    pub instance_id: String,

    /// Lease.
    #[serde(rename = "leaseId")]
    pub lease_id: String,
}
