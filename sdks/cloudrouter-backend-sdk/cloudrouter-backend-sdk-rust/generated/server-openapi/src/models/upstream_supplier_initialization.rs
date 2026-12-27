use serde::{Deserialize, Serialize};

/// Upstream supplier initialization schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamSupplierInitialization {
    /// Created field on upstream supplier initialization.
    pub created: i64,

    /// Skipped field on upstream supplier initialization.
    pub skipped: i64,

    /// Total field on upstream supplier initialization.
    pub total: i64,

    /// Updated field on upstream supplier initialization.
    pub updated: i64,
}
