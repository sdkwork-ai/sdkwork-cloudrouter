use serde::{Deserialize, Serialize};

use crate::models::{AdminReferralStrategy, PageInfo};

/// Admin referral strategy list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminReferralStrategyListResponse {
    /// Items field on admin referral strategy list response.
    pub items: Vec<AdminReferralStrategy>,

    /// Page info field on admin referral strategy list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
