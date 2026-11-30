use serde::{Deserialize, Serialize};

use crate::models::{PageInfo};

/// TokenLimitRulePage contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct TokenLimitRulePage {
    /// items field on TokenLimitRulePage.
    pub items: Vec<std::collections::HashMap<String, String>>,

    /// Page info field on token limit rule page.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
