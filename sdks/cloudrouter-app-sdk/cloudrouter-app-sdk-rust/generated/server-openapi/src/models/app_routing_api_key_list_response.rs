use serde::{Deserialize, Serialize};

use crate::models::{AppRoutingApiKey, PageInfo};

/// App routing api key list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingApiKeyListResponse {
    /// Items field on app routing api key list response.
    pub items: Vec<AppRoutingApiKey>,

    /// Page info field on app routing api key list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
