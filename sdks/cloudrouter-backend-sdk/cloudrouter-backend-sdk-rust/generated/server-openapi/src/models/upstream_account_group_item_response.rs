use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccountGroup};

/// Upstream account group item response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupItemResponse {
    /// Item field on upstream account group item response.
    pub item: UpstreamAccountGroup,
}
