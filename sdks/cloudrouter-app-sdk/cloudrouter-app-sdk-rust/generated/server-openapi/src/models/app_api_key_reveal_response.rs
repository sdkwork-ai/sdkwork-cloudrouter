use serde::{Deserialize, Serialize};

use crate::models::{AppApiKeyItem};

/// App api key reveal response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppApiKeyRevealResponse {
    /// Item field on app api key reveal response.
    pub item: AppApiKeyItem,

    /// Plaintext of the revealed key, returned only by this audited operation.
    #[serde(rename = "rawKey")]
    pub raw_key: String,
}
