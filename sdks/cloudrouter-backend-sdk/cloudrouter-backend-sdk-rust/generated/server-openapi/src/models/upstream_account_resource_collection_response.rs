use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccountResourceCollection};

/// Upstream account resource collection response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountResourceCollectionResponse {
    /// Item field on upstream account resource collection response.
    pub item: UpstreamAccountResourceCollection,
}
