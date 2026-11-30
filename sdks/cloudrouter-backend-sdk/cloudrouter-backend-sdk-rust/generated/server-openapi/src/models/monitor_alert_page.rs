use serde::{Deserialize, Serialize};

use crate::models::{PageInfo};

/// MonitorAlertPage contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct MonitorAlertPage {
    /// items field on MonitorAlertPage.
    pub items: Vec<std::collections::HashMap<String, String>>,

    /// Page info field on monitor alert page.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
