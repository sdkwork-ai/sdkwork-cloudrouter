use serde::{Deserialize, Serialize};

use crate::models::{UpstreamSupplierEndpointInput};

/// Replace upstream supplier endpoints request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct ReplaceUpstreamSupplierEndpointsRequest {
    /// Items field on replace upstream supplier endpoints request.
    pub items: Vec<UpstreamSupplierEndpointInput>,
}
