use serde::{Deserialize, Serialize};

/// Upstream resource group catalog item schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamResourceGroupCatalogItem {
    /// Capabilities field on upstream resource group catalog item.
    pub capabilities: Vec<String>,

    /// Description field on upstream resource group catalog item.
    pub description: String,

    /// Group code field on upstream resource group catalog item.
    #[serde(rename = "groupCode")]
    pub group_code: String,

    /// Group name field on upstream resource group catalog item.
    #[serde(rename = "groupName")]
    pub group_name: String,

    /// Group type field on upstream resource group catalog item.
    #[serde(rename = "groupType")]
    pub group_type: String,

    /// Resource count field on upstream resource group catalog item.
    #[serde(rename = "resourceCount")]
    pub resource_count: String,

    /// Selection mode field on upstream resource group catalog item.
    #[serde(rename = "selectionMode")]
    pub selection_mode: String,

    /// Sort order field on upstream resource group catalog item.
    #[serde(rename = "sortOrder")]
    pub sort_order: String,

    /// Vendor codes field on upstream resource group catalog item.
    #[serde(rename = "vendorCodes")]
    pub vendor_codes: Vec<String>,
}
