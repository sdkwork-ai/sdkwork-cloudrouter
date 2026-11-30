use serde::{Deserialize, Serialize};

use crate::models::{UpstreamSupplierResourceCollection};

/// Upstream supplier resource collection response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamSupplierResourceCollectionResponse {
    /// Item field on upstream supplier resource collection response.
    pub item: UpstreamSupplierResourceCollection,
}
