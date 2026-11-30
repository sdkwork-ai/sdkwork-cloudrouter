use serde::{Deserialize, Serialize};

/// Recharge package mutation request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct RechargePackageMutationRequest {
    /// Bonus points field on recharge package mutation request.
    #[serde(rename = "bonusPoints")]
    pub bonus_points: String,

    /// Currency code field on recharge package mutation request.
    #[serde(rename = "currencyCode")]
    pub currency_code: String,

    /// Discount rate percentage: 100 means no discount, 90 means pay 90 percent of the price.
    pub discount: i64,

    /// Price amount field on recharge package mutation request.
    #[serde(rename = "priceAmount")]
    pub price_amount: String,

    /// Status field on recharge package mutation request.
    pub status: String,
}
