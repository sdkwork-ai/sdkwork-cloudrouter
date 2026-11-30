use serde::{Deserialize, Serialize};

/// Official pricing meter facet schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OfficialPricingMeterFacet {
    /// Code field on official pricing meter facet.
    pub code: String,

    /// Count field on official pricing meter facet.
    pub count: String,

    /// Display name field on official pricing meter facet.
    #[serde(rename = "displayName")]
    pub display_name: String,

    /// Id field on official pricing meter facet.
    pub id: String,

    /// Unit code field on official pricing meter facet.
    #[serde(rename = "unitCode")]
    pub unit_code: String,
}
