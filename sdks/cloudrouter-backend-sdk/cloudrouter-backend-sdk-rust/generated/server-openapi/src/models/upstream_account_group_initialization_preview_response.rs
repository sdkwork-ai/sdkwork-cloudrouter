use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccountGroupModelListEntry};

/// Upstream account group initialization preview response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupInitializationPreviewResponse {
    /// Models field on upstream account group initialization preview response.
    pub models: Vec<UpstreamAccountGroupModelListEntry>,

    /// Vendors field on upstream account group initialization preview response.
    pub vendors: Vec<String>,
}
