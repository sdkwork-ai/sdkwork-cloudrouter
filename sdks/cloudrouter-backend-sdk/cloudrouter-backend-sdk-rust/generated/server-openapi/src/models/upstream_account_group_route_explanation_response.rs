use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccountGroupRouteExplanation};

/// Upstream account group route explanation response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupRouteExplanationResponse {
    /// Item field on upstream account group route explanation response.
    pub item: UpstreamAccountGroupRouteExplanation,
}
