use serde::{Deserialize, Serialize};

use crate::models::{AdminReferralRelation, PageInfo};

/// Admin referral relation list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminReferralRelationListResponse {
    /// Items field on admin referral relation list response.
    pub items: Vec<AdminReferralRelation>,

    /// Page info field on admin referral relation list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
