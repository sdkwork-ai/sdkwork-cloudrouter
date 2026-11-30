use serde::{Deserialize, Serialize};

use crate::models::{PageInfo, UpstreamAccount};

/// Upstream account list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountListResponse {
    /// Items field on upstream account list response.
    pub items: Vec<UpstreamAccount>,

    /// Page info field on upstream account list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
