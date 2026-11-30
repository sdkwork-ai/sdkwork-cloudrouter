use serde::{Deserialize, Serialize};

use crate::models::{PageInfo, UpstreamAccountGroupMember};

/// Upstream account group member list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupMemberListResponse {
    /// Items field on upstream account group member list response.
    pub items: Vec<UpstreamAccountGroupMember>,

    /// Page info field on upstream account group member list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
