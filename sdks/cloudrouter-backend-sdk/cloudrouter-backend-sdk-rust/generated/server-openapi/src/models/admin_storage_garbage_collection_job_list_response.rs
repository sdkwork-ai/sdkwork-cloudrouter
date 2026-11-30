use serde::{Deserialize, Serialize};

use crate::models::{AdminStorageGarbageCollectionJob, PageInfo};

/// Admin storage garbage collection job list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminStorageGarbageCollectionJobListResponse {
    /// Items field on admin storage garbage collection job list response.
    pub items: Vec<AdminStorageGarbageCollectionJob>,

    /// Page info field on admin storage garbage collection job list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
