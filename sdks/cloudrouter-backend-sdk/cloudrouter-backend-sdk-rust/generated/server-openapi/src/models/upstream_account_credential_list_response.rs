use serde::{Deserialize, Serialize};

use crate::models::{PageInfo, UpstreamAccountCredential};

/// Upstream account credential list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountCredentialListResponse {
    /// Items field on upstream account credential list response.
    pub items: Vec<UpstreamAccountCredential>,

    /// Page info field on upstream account credential list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
