use serde::{Deserialize, Serialize};

use crate::models::{PageInfo, UpstreamSupplierAuthMethod};

/// Upstream supplier auth method list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamSupplierAuthMethodListResponse {
    /// Items field on upstream supplier auth method list response.
    pub items: Vec<UpstreamSupplierAuthMethod>,

    /// Page info field on upstream supplier auth method list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
