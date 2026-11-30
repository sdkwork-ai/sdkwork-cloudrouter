use serde::{Deserialize, Serialize};

use crate::models::{AdminPricingRule, PageInfo};

/// Admin pricing rule list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminPricingRuleListResponse {
    /// Items field on admin pricing rule list response.
    pub items: Vec<AdminPricingRule>,

    /// Page info field on admin pricing rule list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
