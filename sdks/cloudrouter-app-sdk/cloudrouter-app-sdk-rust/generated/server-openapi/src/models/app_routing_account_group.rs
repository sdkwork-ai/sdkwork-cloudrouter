use serde::{Deserialize, Serialize};

/// App routing account group schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingAccountGroup {
    /// Authorized field on app routing account group.
    pub authorized: bool,

    /// Available account count field on app routing account group.
    #[serde(rename = "availableAccountCount")]
    pub available_account_count: String,

    /// Description field on app routing account group.
    pub description: String,

    /// Fallback mode field on app routing account group.
    #[serde(rename = "fallbackMode")]
    pub fallback_mode: String,

    /// Group code field on app routing account group.
    #[serde(rename = "groupCode")]
    pub group_code: String,

    /// Group name field on app routing account group.
    #[serde(rename = "groupName")]
    pub group_name: String,

    /// Id field on app routing account group.
    pub id: String,

    /// Member account count field on app routing account group.
    #[serde(rename = "memberAccountCount")]
    pub member_account_count: String,

    /// Modalities field on app routing account group.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub modalities: Option<Vec<String>>,

    /// Resource codes field on app routing account group.
    #[serde(rename = "resourceCodes")]
    pub resource_codes: Vec<String>,

    /// Resource group codes field on app routing account group.
    #[serde(rename = "resourceGroupCodes")]
    pub resource_group_codes: Vec<String>,

    /// Routing strategy field on app routing account group.
    #[serde(rename = "routingStrategy")]
    pub routing_strategy: String,

    /// Sale multiplier field on app routing account group.
    #[serde(rename = "saleMultiplier")]
    pub sale_multiplier: String,

    /// Status field on app routing account group.
    pub status: String,

    /// Tags field on app routing account group.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tags: Option<Vec<String>>,

    /// Vendor code field on app routing account group.
    #[serde(rename = "vendorCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub vendor_code: Option<String>,
}
