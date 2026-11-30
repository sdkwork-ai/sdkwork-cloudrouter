use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccountGroupMember};

/// Upstream account group member collection schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupMemberCollection {
    /// Id field on upstream account group member collection.
    pub id: String,

    /// Items field on upstream account group member collection.
    pub items: Vec<UpstreamAccountGroupMember>,
}
