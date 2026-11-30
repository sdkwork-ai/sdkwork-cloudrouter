use serde::{Deserialize, Serialize};

/// App routing model group option schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingModelGroupOption {
    /// Group code field on app routing model group option.
    #[serde(rename = "groupCode")]
    pub group_code: String,

    /// Group id field on app routing model group option.
    #[serde(rename = "groupId")]
    pub group_id: String,

    /// Group name field on app routing model group option.
    #[serde(rename = "groupName")]
    pub group_name: String,

    /// Is default field on app routing model group option.
    #[serde(rename = "isDefault")]
    pub is_default: bool,

    /// Selected field on app routing model group option.
    pub selected: bool,
}
