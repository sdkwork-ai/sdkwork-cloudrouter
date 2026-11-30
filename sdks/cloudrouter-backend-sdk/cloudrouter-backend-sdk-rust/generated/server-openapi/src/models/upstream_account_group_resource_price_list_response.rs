use serde::{Deserialize, Serialize};

use crate::models::{PageInfo, UpstreamAccountGroupResourcePrice};

/// Upstream account group resource price list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupResourcePriceListResponse {
    /// Items field on upstream account group resource price list response.
    pub items: Vec<UpstreamAccountGroupResourcePrice>,

    /// Page info field on upstream account group resource price list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
