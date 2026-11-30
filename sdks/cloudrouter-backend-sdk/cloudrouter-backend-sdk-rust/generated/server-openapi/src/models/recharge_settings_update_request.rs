use serde::{Deserialize, Serialize};

/// Recharge settings update request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct RechargeSettingsUpdateRequest {
    /// Base currency code field on recharge settings update request.
    #[serde(rename = "baseCurrencyCode")]
    pub base_currency_code: String,

    /// Base points per cny field on recharge settings update request.
    #[serde(rename = "basePointsPerCny")]
    pub base_points_per_cny: String,

    /// Currency to cny rates field on recharge settings update request.
    #[serde(rename = "currencyToCnyRates")]
    pub currency_to_cny_rates: std::collections::HashMap<String, String>,
}
