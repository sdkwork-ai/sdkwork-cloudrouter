use serde::{Deserialize, Serialize};

use crate::models::{UpstreamResourceEntitlementInput};

/// Replace upstream supplier resources request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct ReplaceUpstreamSupplierResourcesRequest {
    /// Items field on replace upstream supplier resources request.
    pub items: Vec<UpstreamResourceEntitlementInput>,
}
