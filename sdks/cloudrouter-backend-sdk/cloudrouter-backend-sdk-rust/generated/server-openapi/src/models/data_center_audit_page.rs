use serde::{Deserialize, Serialize};

use crate::models::{DataCenterAudit, PageInfo};

/// Data center audit page schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct DataCenterAuditPage {
    /// Items field on data center audit page.
    pub items: Vec<DataCenterAudit>,

    /// Page info field on data center audit page.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
