use serde::{Deserialize, Serialize};

/// OpenAI-compatible open ai recharge option schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OpenAiRechargeOption {
    /// Extra points granted on top of `points`.
    #[serde(rename = "bonusPoints")]
    pub bonus_points: i64,

    /// ISO-4217 currency code of `priceAmount`.
    #[serde(rename = "currencyCode")]
    pub currency_code: String,

    /// Total points granted once paid.
    #[serde(rename = "grantAmount")]
    pub grant_amount: i64,

    /// Display label for the package.
    pub label: String,

    /// Relay-owned package identifier.
    #[serde(rename = "packageId")]
    pub package_id: String,

    /// Base points granted by the package.
    pub points: i64,

    /// Price in major units as a decimal string.
    #[serde(rename = "priceAmount")]
    pub price_amount: String,

    /// Whether the relay recommends this package.
    pub recommended: bool,
}
