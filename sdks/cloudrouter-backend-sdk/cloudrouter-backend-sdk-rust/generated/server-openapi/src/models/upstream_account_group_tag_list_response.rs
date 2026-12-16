use serde::{Deserialize, Serialize};

use crate::models::{PageInfo, UpstreamAccountGroupTag};

/// Upstream account group tag list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupTagListResponse {
    /// Items field on upstream account group tag list response.
    pub items: Vec<UpstreamAccountGroupTag>,

    /// Page info field on upstream account group tag list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
