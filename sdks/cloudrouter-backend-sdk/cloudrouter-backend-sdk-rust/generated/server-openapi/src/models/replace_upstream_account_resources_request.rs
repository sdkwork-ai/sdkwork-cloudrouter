use serde::{Deserialize, Serialize};

use crate::models::{UpstreamResourceEntitlementInput};

/// Replace upstream account resources request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct ReplaceUpstreamAccountResourcesRequest {
    /// Items field on replace upstream account resources request.
    pub items: Vec<UpstreamResourceEntitlementInput>,
}
