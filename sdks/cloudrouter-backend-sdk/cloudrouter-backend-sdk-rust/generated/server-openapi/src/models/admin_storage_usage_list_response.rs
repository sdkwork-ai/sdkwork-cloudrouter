use serde::{Deserialize, Serialize};

use crate::models::{AdminStorageUsage, PageInfo};

/// Admin storage usage list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminStorageUsageListResponse {
    /// Items field on admin storage usage list response.
    pub items: Vec<AdminStorageUsage>,

    /// Page info field on admin storage usage list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
