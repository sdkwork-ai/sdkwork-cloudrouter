use serde::{Deserialize, Serialize};

/// Official pricing region option schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OfficialPricingRegionOption {
    /// Currency code field on official pricing region option.
    #[serde(rename = "currencyCode")]
    pub currency_code: String,

    /// Is global field on official pricing region option.
    #[serde(rename = "isGlobal")]
    pub is_global: bool,

    /// Rate count field on official pricing region option.
    #[serde(rename = "rateCount")]
    pub rate_count: i64,

    /// Region code field on official pricing region option.
    #[serde(rename = "regionCode")]
    pub region_code: String,
}
