use serde::{Deserialize, Serialize};

use crate::models::{AppRoutingApiKeyAccountGroup};

/// App routing api key schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingApiKey {
    /// Account groups field on app routing api key.
    #[serde(rename = "accountGroups")]
    pub account_groups: Vec<AppRoutingApiKeyAccountGroup>,

    /// Created at field on app routing api key.
    #[serde(rename = "createdAt")]
    pub created_at: String,

    /// Display key field on app routing api key.
    #[serde(rename = "displayKey")]
    pub display_key: String,

    /// Id field on app routing api key.
    pub id: String,

    /// Name field on app routing api key.
    pub name: String,

    /// Status field on app routing api key.
    pub status: String,

    /// Total usage field on app routing api key.
    #[serde(rename = "totalUsage")]
    pub total_usage: String,
}
