use serde::{Deserialize, Serialize};

use crate::models::{OfficialPricingFormulaTerm};

/// Official pricing formula schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OfficialPricingFormula {
    /// Constant units field on official pricing formula.
    #[serde(rename = "constantUnits")]
    pub constant_units: String,

    /// Formula code field on official pricing formula.
    #[serde(rename = "formulaCode")]
    pub formula_code: String,

    /// Formula version field on official pricing formula.
    #[serde(rename = "formulaVersion")]
    pub formula_version: String,

    /// Maximum units field on official pricing formula.
    #[serde(rename = "maximumUnits")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub maximum_units: Option<String>,

    /// Minimum units field on official pricing formula.
    #[serde(rename = "minimumUnits")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub minimum_units: Option<String>,

    /// Quantity coefficient field on official pricing formula.
    #[serde(rename = "quantityCoefficient")]
    pub quantity_coefficient: String,

    /// Terms field on official pricing formula.
    pub terms: Vec<OfficialPricingFormulaTerm>,
}
