use serde::{Deserialize, Serialize};

/// Official pricing rate condition schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OfficialPricingRateCondition {
    /// Dimension code field on official pricing rate condition.
    #[serde(rename = "dimensionCode")]
    pub dimension_code: String,

    /// Operator code field on official pricing rate condition.
    #[serde(rename = "operatorCode")]
    pub operator_code: String,

    /// Value field on official pricing rate condition.
    pub value: String,
}
