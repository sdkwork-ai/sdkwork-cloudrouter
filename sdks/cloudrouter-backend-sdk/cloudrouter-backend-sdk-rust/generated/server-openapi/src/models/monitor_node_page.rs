use serde::{Deserialize, Serialize};

use crate::models::{PageInfo};

/// MonitorNodePage contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct MonitorNodePage {
    /// items field on MonitorNodePage.
    pub items: Vec<std::collections::HashMap<String, String>>,

    /// Page info field on monitor node page.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
