use serde::{Deserialize, Serialize};

use crate::models::{AppApiKeyItem};

/// Create api key response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct CreateApiKeyResponse {
    /// Item field on create api key response.
    pub item: AppApiKeyItem,

    /// Full raw API key secret returned exactly once by the create operation.
    #[serde(rename = "rawKey")]
    pub raw_key: String,
}
