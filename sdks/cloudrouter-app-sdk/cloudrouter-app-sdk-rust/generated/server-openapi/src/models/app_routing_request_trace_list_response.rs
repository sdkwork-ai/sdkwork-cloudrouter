use serde::{Deserialize, Serialize};

use crate::models::{AppRoutingRequestTrace, PageInfo};

/// App routing request trace list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingRequestTraceListResponse {
    /// Items field on app routing request trace list response.
    pub items: Vec<AppRoutingRequestTrace>,

    /// Page info field on app routing request trace list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
