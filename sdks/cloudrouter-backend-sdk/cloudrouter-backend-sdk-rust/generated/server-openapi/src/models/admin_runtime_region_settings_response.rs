use serde::{Deserialize, Serialize};

/// AdminRuntimeRegionSettingsResponse contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminRuntimeRegionSettingsResponse {
    /// currentRegionCode field on AdminRuntimeRegionSettingsResponse.
    #[serde(rename = "currentRegionCode")]
    pub current_region_code: String,

    /// currentRegionName field on AdminRuntimeRegionSettingsResponse.
    #[serde(rename = "currentRegionName")]
    pub current_region_name: String,

    /// remark field on AdminRuntimeRegionSettingsResponse.
    pub remark: String,
}
