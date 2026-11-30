use serde::{Deserialize, Serialize};

use crate::models::{UpstreamSupplierAuthMethodCollection};

/// Upstream supplier auth method collection response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamSupplierAuthMethodCollectionResponse {
    /// Item field on upstream supplier auth method collection response.
    pub item: UpstreamSupplierAuthMethodCollection,
}
