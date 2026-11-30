use serde::{Deserialize, Serialize};

use crate::models::{UpstreamResourceCatalogItem, UpstreamResourceGroupCatalogItem};

/// Upstream resource catalog response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamResourceCatalogResponse {
    /// Resource groups field on upstream resource catalog response.
    #[serde(rename = "resourceGroups")]
    pub resource_groups: Vec<UpstreamResourceGroupCatalogItem>,

    /// Resources field on upstream resource catalog response.
    pub resources: Vec<UpstreamResourceCatalogItem>,
}
