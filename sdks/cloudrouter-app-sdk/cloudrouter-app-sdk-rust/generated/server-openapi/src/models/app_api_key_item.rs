use serde::{Deserialize, Serialize};

/// Updated API key metadata. Secret material is never returned by update operations.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppApiKeyItem {
    /// Account group field on app api key item.
    #[serde(rename = "accountGroup")]
    pub account_group: String,

    /// Display name snapshot for the bound upstream account group.
    #[serde(rename = "accountGroupName")]
    pub account_group_name: String,

    /// Route binding group codes (priority order), including the default group.
    #[serde(rename = "accountGroups")]
    pub account_groups: Vec<String>,

    /// Created field on app api key item.
    pub created: String,

    /// Whether this key is the current console default for backend runtime API key selection.
    #[serde(rename = "defaultForRuntime")]
    pub default_for_runtime: bool,

    /// Expires field on app api key item.
    pub expires: String,

    /// Route binding group routing policies (priority order), including the default group.
    #[serde(rename = "groupBindings")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub group_bindings: Option<Vec<serde_json::Value>>,

    /// Id field on app api key item.
    pub id: String,

    /// Ip limit field on app api key item.
    #[serde(rename = "ipLimit")]
    pub ip_limit: String,

    /// Masked key field on app api key item.
    #[serde(rename = "maskedKey")]
    pub masked_key: String,

    /// Modalities field on app api key item.
    pub modalities: Vec<String>,

    /// Name field on app api key item.
    pub name: String,

    /// Quota field on app api key item.
    pub quota: String,

    /// Rate field on app api key item.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub rate: Option<String>,

    /// Raw key field on app api key item.
    #[serde(rename = "rawKey")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub raw_key: Option<String>,

    /// Status field on app api key item.
    pub status: String,

    /// Used quota field on app api key item.
    #[serde(rename = "usedQuota")]
    pub used_quota: String,
}
