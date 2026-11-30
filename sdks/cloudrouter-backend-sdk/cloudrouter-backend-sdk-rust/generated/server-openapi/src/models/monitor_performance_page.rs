use serde::{Deserialize, Serialize};

use crate::models::{PageInfo};

/// MonitorPerformancePage contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct MonitorPerformancePage {
    /// items field on MonitorPerformancePage.
    pub items: Vec<std::collections::HashMap<String, String>>,

    /// Page info field on monitor performance page.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
