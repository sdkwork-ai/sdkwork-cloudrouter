use serde::{Deserialize, Serialize};

use crate::models::{PageInfo, UpstreamSupplier};

/// Upstream supplier list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamSupplierListResponse {
    /// Items field on upstream supplier list response.
    pub items: Vec<UpstreamSupplier>,

    /// Page info field on upstream supplier list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
