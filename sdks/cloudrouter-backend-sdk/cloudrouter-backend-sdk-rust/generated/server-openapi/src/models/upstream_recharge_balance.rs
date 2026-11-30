use serde::{Deserialize, Serialize};

/// Live balance of the relay account that owns the recharge API key.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamRechargeBalance {
    /// Amount field on upstream recharge balance.
    pub amount: String,

    /// Checked at field on upstream recharge balance.
    #[serde(rename = "checkedAt")]
    pub checked_at: String,

    /// Currency code field on upstream recharge balance.
    #[serde(rename = "currencyCode")]
    pub currency_code: String,

    /// Frozen field on upstream recharge balance.
    pub frozen: String,

    /// Unit field on upstream recharge balance.
    pub unit: String,
}
