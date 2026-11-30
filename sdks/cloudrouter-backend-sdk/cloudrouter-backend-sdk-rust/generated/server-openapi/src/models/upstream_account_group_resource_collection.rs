use serde::{Deserialize, Serialize};

use crate::models::{UpstreamResourceEntitlement};

/// Upstream account group resource collection schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupResourceCollection {
    /// Id field on upstream account group resource collection.
    pub id: String,

    /// Items field on upstream account group resource collection.
    pub items: Vec<UpstreamResourceEntitlement>,
}
