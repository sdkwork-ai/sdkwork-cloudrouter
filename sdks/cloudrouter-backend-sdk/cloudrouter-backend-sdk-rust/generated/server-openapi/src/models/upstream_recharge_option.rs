use serde::{Deserialize, Serialize};

/// Upstream recharge option schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamRechargeOption {
    /// Bonus points field on upstream recharge option.
    #[serde(rename = "bonusPoints")]
    pub bonus_points: i64,

    /// Currency code field on upstream recharge option.
    #[serde(rename = "currencyCode")]
    pub currency_code: String,

    /// Grant amount field on upstream recharge option.
    #[serde(rename = "grantAmount")]
    pub grant_amount: i64,

    /// Label field on upstream recharge option.
    pub label: String,

    /// Package id field on upstream recharge option.
    #[serde(rename = "packageId")]
    pub package_id: String,

    /// Points field on upstream recharge option.
    pub points: i64,

    /// Price amount field on upstream recharge option.
    #[serde(rename = "priceAmount")]
    pub price_amount: String,

    /// Recommended field on upstream recharge option.
    pub recommended: bool,
}
