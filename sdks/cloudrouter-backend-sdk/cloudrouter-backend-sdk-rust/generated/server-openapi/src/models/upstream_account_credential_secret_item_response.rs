use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccountCredentialSecret};

/// Upstream account credential secret item response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountCredentialSecretItemResponse {
    /// Item field on upstream account credential secret item response.
    pub item: UpstreamAccountCredentialSecret,
}
