use serde::{Deserialize, Serialize};

/// Official pricing product region facet schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OfficialPricingProductRegionFacet {
    /// Code field on official pricing product region facet.
    pub code: String,

    /// Count field on official pricing product region facet.
    pub count: String,

    /// Id field on official pricing product region facet.
    pub id: String,
}
