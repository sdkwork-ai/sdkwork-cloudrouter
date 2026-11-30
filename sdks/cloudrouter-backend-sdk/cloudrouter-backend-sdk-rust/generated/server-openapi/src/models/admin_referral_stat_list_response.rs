use serde::{Deserialize, Serialize};

use crate::models::{AdminReferralStat, PageInfo};

/// Admin referral stat list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminReferralStatListResponse {
    /// Items field on admin referral stat list response.
    pub items: Vec<AdminReferralStat>,

    /// Page info field on admin referral stat list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
