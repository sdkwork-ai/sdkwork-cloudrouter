use serde::{Deserialize, Serialize};

use crate::models::{AppRoutingAccountGroup, PageInfo};

/// App routing account group list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingAccountGroupListResponse {
    /// Items field on app routing account group list response.
    pub items: Vec<AppRoutingAccountGroup>,

    /// Page info field on app routing account group list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
