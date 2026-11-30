use serde::{Deserialize, Serialize};

use crate::models::{PageInfo, UpstreamAccountGroup};

/// Upstream account group list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupListResponse {
    /// Items field on upstream account group list response.
    pub items: Vec<UpstreamAccountGroup>,

    /// Page info field on upstream account group list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
