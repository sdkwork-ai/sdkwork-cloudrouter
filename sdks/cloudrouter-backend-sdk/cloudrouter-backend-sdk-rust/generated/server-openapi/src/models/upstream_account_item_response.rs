use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccount};

/// Upstream account item response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountItemResponse {
    /// Item field on upstream account item response.
    pub item: UpstreamAccount,
}
