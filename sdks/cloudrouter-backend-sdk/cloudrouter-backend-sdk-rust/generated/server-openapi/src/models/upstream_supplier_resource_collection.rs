use serde::{Deserialize, Serialize};

use crate::models::{UpstreamResourceEntitlement};

/// Upstream supplier resource collection schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamSupplierResourceCollection {
    /// Id field on upstream supplier resource collection.
    pub id: String,

    /// Items field on upstream supplier resource collection.
    pub items: Vec<UpstreamResourceEntitlement>,
}
