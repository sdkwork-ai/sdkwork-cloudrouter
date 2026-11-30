use serde::{Deserialize, Serialize};

use crate::models::{UpstreamResourceEntitlementInput};

/// Replace upstream account group resources request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct ReplaceUpstreamAccountGroupResourcesRequest {
    /// Items field on replace upstream account group resources request.
    pub items: Vec<UpstreamResourceEntitlementInput>,
}
