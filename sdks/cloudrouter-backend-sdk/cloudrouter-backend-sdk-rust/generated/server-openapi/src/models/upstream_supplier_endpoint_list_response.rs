use serde::{Deserialize, Serialize};

use crate::models::{PageInfo, UpstreamSupplierEndpoint};

/// Upstream supplier endpoint list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamSupplierEndpointListResponse {
    /// Items field on upstream supplier endpoint list response.
    pub items: Vec<UpstreamSupplierEndpoint>,

    /// Page info field on upstream supplier endpoint list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
