use serde::{Deserialize, Serialize};

use crate::models::{UpstreamSupplierEndpointCollection};

/// Upstream supplier endpoint collection response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamSupplierEndpointCollectionResponse {
    /// Item field on upstream supplier endpoint collection response.
    pub item: UpstreamSupplierEndpointCollection,
}
