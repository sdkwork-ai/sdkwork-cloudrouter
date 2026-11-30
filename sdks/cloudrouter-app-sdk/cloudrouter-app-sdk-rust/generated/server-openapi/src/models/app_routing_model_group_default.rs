use serde::{Deserialize, Serialize};

/// App routing model group default schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingModelGroupDefault {
    /// Account group code field on app routing model group default.
    #[serde(rename = "accountGroupCode")]
    pub account_group_code: String,

    /// Account group id field on app routing model group default.
    #[serde(rename = "accountGroupId")]
    pub account_group_id: String,

    /// Account group name field on app routing model group default.
    #[serde(rename = "accountGroupName")]
    pub account_group_name: String,

    /// Modality field on app routing model group default.
    pub modality: String,

    /// Model field on app routing model group default.
    pub model: String,

    /// Priority field on app routing model group default.
    pub priority: i64,

    /// Scope field on app routing model group default.
    pub scope: String,

    /// Vendor code field on app routing model group default.
    #[serde(rename = "vendorCode")]
    pub vendor_code: String,
}
