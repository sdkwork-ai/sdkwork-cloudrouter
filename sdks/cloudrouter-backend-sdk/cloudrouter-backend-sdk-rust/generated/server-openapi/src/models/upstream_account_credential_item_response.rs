use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccountCredential};

/// Upstream account credential item response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountCredentialItemResponse {
    /// Item field on upstream account credential item response.
    pub item: UpstreamAccountCredential,
}
