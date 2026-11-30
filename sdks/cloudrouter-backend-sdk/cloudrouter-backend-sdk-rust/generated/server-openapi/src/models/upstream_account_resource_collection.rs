use serde::{Deserialize, Serialize};

use crate::models::{UpstreamResourceEntitlement};

/// Upstream account resource collection schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountResourceCollection {
    /// Id field on upstream account resource collection.
    pub id: String,

    /// Items field on upstream account resource collection.
    pub items: Vec<UpstreamResourceEntitlement>,
}
