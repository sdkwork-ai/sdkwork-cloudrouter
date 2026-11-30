use serde::{Deserialize, Serialize};

use crate::models::{PageInfo};

/// ModelLimitRulePage contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct ModelLimitRulePage {
    /// items field on ModelLimitRulePage.
    pub items: Vec<std::collections::HashMap<String, String>>,

    /// Page info field on model limit rule page.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
