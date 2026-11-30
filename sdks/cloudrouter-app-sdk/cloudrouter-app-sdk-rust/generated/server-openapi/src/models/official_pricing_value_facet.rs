use serde::{Deserialize, Serialize};

/// Official pricing value facet schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OfficialPricingValueFacet {
    /// Code field on official pricing value facet.
    pub code: String,

    /// Count field on official pricing value facet.
    pub count: String,

    /// Id field on official pricing value facet.
    pub id: String,
}
