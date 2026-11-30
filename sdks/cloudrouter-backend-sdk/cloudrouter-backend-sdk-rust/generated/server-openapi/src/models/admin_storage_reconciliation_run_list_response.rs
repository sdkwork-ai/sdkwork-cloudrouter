use serde::{Deserialize, Serialize};

use crate::models::{AdminStorageReconciliationRun, PageInfo};

/// Admin storage reconciliation run list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminStorageReconciliationRunListResponse {
    /// Items field on admin storage reconciliation run list response.
    pub items: Vec<AdminStorageReconciliationRun>,

    /// Page info field on admin storage reconciliation run list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
