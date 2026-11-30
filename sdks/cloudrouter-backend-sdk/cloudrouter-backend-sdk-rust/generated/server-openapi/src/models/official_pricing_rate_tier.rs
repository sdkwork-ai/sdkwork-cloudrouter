use serde::{Deserialize, Serialize};

/// Official pricing rate tier schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OfficialPricingRateTier {
    /// Currency code field on official pricing rate tier.
    #[serde(rename = "currencyCode")]
    pub currency_code: String,

    /// Flat amount field on official pricing rate tier.
    #[serde(rename = "flatAmount")]
    pub flat_amount: String,

    /// Lower bound field on official pricing rate tier.
    #[serde(rename = "lowerBound")]
    pub lower_bound: String,

    /// Tier code field on official pricing rate tier.
    #[serde(rename = "tierCode")]
    pub tier_code: String,

    /// Unit price field on official pricing rate tier.
    #[serde(rename = "unitPrice")]
    pub unit_price: String,

    /// Unit size field on official pricing rate tier.
    #[serde(rename = "unitSize")]
    pub unit_size: String,

    /// Upper bound field on official pricing rate tier.
    #[serde(rename = "upperBound")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub upper_bound: Option<String>,
}
