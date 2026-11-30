use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccountGroupMemberCollection};

/// Upstream account group member collection response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupMemberCollectionResponse {
    /// Item field on upstream account group member collection response.
    pub item: UpstreamAccountGroupMemberCollection,
}
