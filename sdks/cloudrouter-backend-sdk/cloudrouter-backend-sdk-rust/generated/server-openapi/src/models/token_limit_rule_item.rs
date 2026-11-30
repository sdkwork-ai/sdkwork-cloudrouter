use serde::{Deserialize, Serialize};

/// TokenLimitRuleItem contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct TokenLimitRuleItem {
    /// burst field on TokenLimitRuleItem.
    pub burst: f64,

    /// id field on TokenLimitRuleItem.
    pub id: String,

    /// keyPrefix field on TokenLimitRuleItem.
    #[serde(rename = "keyPrefix")]
    pub key_prefix: String,

    /// rpd field on TokenLimitRuleItem.
    pub rpd: f64,

    /// rps field on TokenLimitRuleItem.
    pub rps: f64,

    /// status field on TokenLimitRuleItem.
    pub status: String,

    /// user field on TokenLimitRuleItem.
    pub user: String,
}
