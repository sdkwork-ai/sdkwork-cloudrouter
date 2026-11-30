use serde::{Deserialize, Serialize};

/// App routing model group default request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingModelGroupDefaultRequest {
    /// Backward-compatible single-group form; merged into accountGroups.
    #[serde(rename = "accountGroup")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub account_group: Option<String>,

    /// Ordered failover list of group ids or codes; replaces the scope's list.
    #[serde(rename = "accountGroups")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub account_groups: Option<Vec<String>>,

    /// Modality field on app routing model group default request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub modality: Option<String>,

    /// Model field on app routing model group default request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub model: Option<String>,

    /// Scope field on app routing model group default request.
    pub scope: String,

    /// Vendor code field on app routing model group default request.
    #[serde(rename = "vendorCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub vendor_code: Option<String>,
}
