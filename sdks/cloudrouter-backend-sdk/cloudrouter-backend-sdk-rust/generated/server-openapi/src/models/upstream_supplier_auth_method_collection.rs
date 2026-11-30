use serde::{Deserialize, Serialize};

use crate::models::{UpstreamSupplierAuthMethod};

/// Upstream supplier auth method collection schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamSupplierAuthMethodCollection {
    /// Id field on upstream supplier auth method collection.
    pub id: String,

    /// Items field on upstream supplier auth method collection.
    pub items: Vec<UpstreamSupplierAuthMethod>,
}
