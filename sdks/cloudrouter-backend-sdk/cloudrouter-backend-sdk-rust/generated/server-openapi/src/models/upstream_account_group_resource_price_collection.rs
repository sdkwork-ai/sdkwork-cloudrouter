use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccountGroupResourcePrice};

/// Upstream account group resource price collection schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupResourcePriceCollection {
    /// Id field on upstream account group resource price collection.
    pub id: String,

    /// Items field on upstream account group resource price collection.
    pub items: Vec<UpstreamAccountGroupResourcePrice>,
}
