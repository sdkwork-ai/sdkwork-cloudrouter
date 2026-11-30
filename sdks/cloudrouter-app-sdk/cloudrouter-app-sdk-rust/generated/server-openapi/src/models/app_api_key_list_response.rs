use serde::{Deserialize, Serialize};

use crate::models::{AppApiKeyItem, PageInfo};

/// App api key list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppApiKeyListResponse {
    /// Items field on app api key list response.
    pub items: Vec<AppApiKeyItem>,

    /// Page info field on app api key list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
