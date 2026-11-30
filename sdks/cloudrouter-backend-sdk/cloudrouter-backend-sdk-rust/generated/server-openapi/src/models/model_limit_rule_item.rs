use serde::{Deserialize, Serialize};

/// ModelLimitRuleItem contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct ModelLimitRuleItem {
    /// Upstream account group code.
    #[serde(rename = "accountGroup")]
    pub account_group: String,

    /// Upstream account group identifier.
    #[serde(rename = "accountGroupId")]
    pub account_group_id: String,

    /// Upstream account group display name.
    #[serde(rename = "accountGroupName")]
    pub account_group_name: String,

    /// id field on ModelLimitRuleItem.
    pub id: String,

    /// model field on ModelLimitRuleItem.
    pub model: String,

    /// rpm field on ModelLimitRuleItem.
    pub rpm: f64,

    /// status field on ModelLimitRuleItem.
    pub status: String,

    /// tpm field on ModelLimitRuleItem.
    pub tpm: f64,
}
