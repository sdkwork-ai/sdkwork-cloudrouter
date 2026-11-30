use serde::{Deserialize, Serialize};

use crate::models::{AdminDefaultRegionItem, PageInfo};

/// Admin default region list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminDefaultRegionListResponse {
    /// Items field on admin default region list response.
    pub items: Vec<AdminDefaultRegionItem>,

    /// Page info field on admin default region list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
