use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccountGroupResourcePriceCollection};

/// Upstream account group resource price collection response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupResourcePriceCollectionResponse {
    /// Item field on upstream account group resource price collection response.
    pub item: UpstreamAccountGroupResourcePriceCollection,
}
