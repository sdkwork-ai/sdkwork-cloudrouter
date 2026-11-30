use serde::{Deserialize, Serialize};

/// AdminRuntimeRegionSettingsUpdateRequest contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminRuntimeRegionSettingsUpdateRequest {
    /// currentRegionCode field on AdminRuntimeRegionSettingsUpdateRequest.
    #[serde(rename = "currentRegionCode")]
    pub current_region_code: String,

    /// currentRegionName field on AdminRuntimeRegionSettingsUpdateRequest.
    #[serde(rename = "currentRegionName")]
    pub current_region_name: String,

    /// remark field on AdminRuntimeRegionSettingsUpdateRequest.
    pub remark: String,
}
