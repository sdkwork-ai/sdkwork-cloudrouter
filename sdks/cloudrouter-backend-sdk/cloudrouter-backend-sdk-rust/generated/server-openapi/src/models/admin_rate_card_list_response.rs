use serde::{Deserialize, Serialize};

use crate::models::{AdminRateCard, PageInfo};

/// Admin rate card list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminRateCardListResponse {
    /// Items field on admin rate card list response.
    pub items: Vec<AdminRateCard>,

    /// Page info field on admin rate card list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
