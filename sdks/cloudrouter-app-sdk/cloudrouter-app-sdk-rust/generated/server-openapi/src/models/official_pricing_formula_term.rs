use serde::{Deserialize, Serialize};

/// Official pricing formula term schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OfficialPricingFormulaTerm {
    /// Coefficient field on official pricing formula term.
    pub coefficient: String,

    /// Dimension code field on official pricing formula term.
    #[serde(rename = "dimensionCode")]
    pub dimension_code: String,

    /// Term code field on official pricing formula term.
    #[serde(rename = "termCode")]
    pub term_code: String,
}
