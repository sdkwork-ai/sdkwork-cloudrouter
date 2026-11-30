use serde::{Deserialize, Serialize};

use crate::models::{PageInfo};

/// FirewallRulePage contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct FirewallRulePage {
    /// items field on FirewallRulePage.
    pub items: Vec<std::collections::HashMap<String, String>>,

    /// Page info field on firewall rule page.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
