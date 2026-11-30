use serde::{Deserialize, Serialize};

use crate::models::{DataCenterSource, PageInfo};

/// Data center source page schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct DataCenterSourcePage {
    /// Items field on data center source page.
    pub items: Vec<DataCenterSource>,

    /// Page info field on data center source page.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
