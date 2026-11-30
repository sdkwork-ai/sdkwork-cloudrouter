use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccountGroupResourceCollection};

/// Upstream account group resource collection response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupResourceCollectionResponse {
    /// Item field on upstream account group resource collection response.
    pub item: UpstreamAccountGroupResourceCollection,
}
