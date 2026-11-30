use serde::{Deserialize, Serialize};

use crate::models::{AdminExchangeRule, PageInfo};

/// Admin exchange rule list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminExchangeRuleListResponse {
    /// Items field on admin exchange rule list response.
    pub items: Vec<AdminExchangeRule>,

    /// Page info field on admin exchange rule list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
