use serde::{Deserialize, Serialize};

use crate::models::{DataCenterTable, PageInfo};

/// Data center table page schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct DataCenterTablePage {
    /// Items field on data center table page.
    pub items: Vec<DataCenterTable>,

    /// Page info field on data center table page.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
