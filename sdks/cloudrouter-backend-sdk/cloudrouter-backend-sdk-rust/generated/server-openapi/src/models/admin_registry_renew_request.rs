use serde::{Deserialize, Serialize};

/// Renew lease.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminRegistryRenewRequest {
    /// Lease TTL seconds.
    #[serde(rename = "leaseTtlSeconds")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub lease_ttl_seconds: Option<i64>,
}
