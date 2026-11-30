use serde::{Deserialize, Serialize};

/// Official pricing region facet schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OfficialPricingRegionFacet {
    /// Code field on official pricing region facet.
    pub code: String,

    /// Count field on official pricing region facet.
    pub count: String,

    /// Id field on official pricing region facet.
    pub id: String,
}
