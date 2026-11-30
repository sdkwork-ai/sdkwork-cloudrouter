use serde::{Deserialize, Serialize};

use crate::models::{PageInfo, UpstreamResourceEntitlement};

/// Upstream supplier resource list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamSupplierResourceListResponse {
    /// Items field on upstream supplier resource list response.
    pub items: Vec<UpstreamResourceEntitlement>,

    /// Page info field on upstream supplier resource list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
