use serde::{Deserialize, Serialize};

use crate::models::{AdminPricingPlan, PageInfo};

/// Admin pricing plan list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminPricingPlanListResponse {
    /// Items field on admin pricing plan list response.
    pub items: Vec<AdminPricingPlan>,

    /// Page info field on admin pricing plan list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
