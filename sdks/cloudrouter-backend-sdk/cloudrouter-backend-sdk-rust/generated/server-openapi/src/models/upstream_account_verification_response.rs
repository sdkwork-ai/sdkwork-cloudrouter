use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccountVerification};

/// Upstream account verification response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountVerificationResponse {
    /// Item field on upstream account verification response.
    pub item: UpstreamAccountVerification,
}
