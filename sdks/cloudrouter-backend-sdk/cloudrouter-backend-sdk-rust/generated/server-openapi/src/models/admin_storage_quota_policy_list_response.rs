use serde::{Deserialize, Serialize};

use crate::models::{AdminStorageQuotaPolicy, PageInfo};

/// Admin storage quota policy list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminStorageQuotaPolicyListResponse {
    /// Items field on admin storage quota policy list response.
    pub items: Vec<AdminStorageQuotaPolicy>,

    /// Page info field on admin storage quota policy list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
