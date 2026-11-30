use serde::{Deserialize, Serialize};

use crate::models::{UpstreamSupplierEndpoint};

/// Upstream supplier endpoint collection schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamSupplierEndpointCollection {
    /// Id field on upstream supplier endpoint collection.
    pub id: String,

    /// Items field on upstream supplier endpoint collection.
    pub items: Vec<UpstreamSupplierEndpoint>,
}
