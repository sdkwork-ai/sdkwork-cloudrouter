use serde::{Deserialize, Serialize};

/// Official upstream account group plan item schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OfficialUpstreamAccountGroupPlanItem {
    /// Group code field on official upstream account group plan item.
    #[serde(rename = "groupCode")]
    pub group_code: String,

    /// Group name field on official upstream account group plan item.
    #[serde(rename = "groupName")]
    pub group_name: String,

    /// Group type field on official upstream account group plan item.
    #[serde(rename = "groupType")]
    pub group_type: String,

    /// Vendor code field on official upstream account group plan item.
    #[serde(rename = "vendorCode")]
    pub vendor_code: String,

    /// Vendor name field on official upstream account group plan item.
    #[serde(rename = "vendorName")]
    pub vendor_name: String,
}
