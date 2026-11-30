use serde::{Deserialize, Serialize};

/// Upstream resource catalog item schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamResourceCatalogItem {
    /// Api endpoint code field on upstream resource catalog item.
    #[serde(rename = "apiEndpointCode")]
    pub api_endpoint_code: String,

    /// Capabilities field on upstream resource catalog item.
    pub capabilities: Vec<String>,

    /// Capability field on upstream resource catalog item.
    pub capability: String,

    /// Display name field on upstream resource catalog item.
    #[serde(rename = "displayName")]
    pub display_name: String,

    /// Modality code field on upstream resource catalog item.
    #[serde(rename = "modalityCode")]
    pub modality_code: String,

    /// Resource code field on upstream resource catalog item.
    #[serde(rename = "resourceCode")]
    pub resource_code: String,

    /// Resource type field on upstream resource catalog item.
    #[serde(rename = "resourceType")]
    pub resource_type: String,

    /// Sort order field on upstream resource catalog item.
    #[serde(rename = "sortOrder")]
    pub sort_order: String,

    /// Vendor code field on upstream resource catalog item.
    #[serde(rename = "vendorCode")]
    pub vendor_code: String,
}
