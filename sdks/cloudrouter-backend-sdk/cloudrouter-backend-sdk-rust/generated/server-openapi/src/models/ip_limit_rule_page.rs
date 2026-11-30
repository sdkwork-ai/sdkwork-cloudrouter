use serde::{Deserialize, Serialize};

use crate::models::{PageInfo};

/// IpLimitRulePage contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct IpLimitRulePage {
    /// items field on IpLimitRulePage.
    pub items: Vec<std::collections::HashMap<String, String>>,

    /// Page info field on ip limit rule page.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
