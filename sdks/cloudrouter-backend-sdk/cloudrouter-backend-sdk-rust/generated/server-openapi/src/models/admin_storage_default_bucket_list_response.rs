use serde::{Deserialize, Serialize};

use crate::models::{AdminStorageDefaultBucket, PageInfo};

/// Admin storage default bucket list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminStorageDefaultBucketListResponse {
    /// Items field on admin storage default bucket list response.
    pub items: Vec<AdminStorageDefaultBucket>,

    /// Page info field on admin storage default bucket list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
