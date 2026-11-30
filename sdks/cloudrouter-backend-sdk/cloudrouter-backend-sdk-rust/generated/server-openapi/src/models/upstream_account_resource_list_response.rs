use serde::{Deserialize, Serialize};

use crate::models::{PageInfo, UpstreamResourceEntitlement};

/// Upstream account resource list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountResourceListResponse {
    /// Items field on upstream account resource list response.
    pub items: Vec<UpstreamResourceEntitlement>,

    /// Page info field on upstream account resource list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
