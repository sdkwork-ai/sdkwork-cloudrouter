use serde::{Deserialize, Serialize};

use crate::models::{DataCenterExport, PageInfo};

/// Data center export page schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct DataCenterExportPage {
    /// Items field on data center export page.
    pub items: Vec<DataCenterExport>,

    /// Page info field on data center export page.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
