use serde::{Deserialize, Serialize};

use crate::models::{AdminRecordLogItem, PageInfo};

/// Admin record page schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminRecordPage {
    /// Items field on admin record page.
    pub items: Vec<AdminRecordLogItem>,

    /// Page info field on admin record page.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
