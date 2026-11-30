use serde::{Deserialize, Serialize};

/// Admin recharge settings schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminRechargeSettings {
    /// Base currency code field on admin recharge settings.
    #[serde(rename = "baseCurrencyCode")]
    pub base_currency_code: String,

    /// Base points per cny field on admin recharge settings.
    #[serde(rename = "basePointsPerCny")]
    pub base_points_per_cny: String,

    /// Currency to cny rates field on admin recharge settings.
    #[serde(rename = "currencyToCnyRates")]
    pub currency_to_cny_rates: std::collections::HashMap<String, String>,
}
