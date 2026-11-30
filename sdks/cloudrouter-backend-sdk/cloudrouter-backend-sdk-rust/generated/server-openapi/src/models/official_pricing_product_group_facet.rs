use serde::{Deserialize, Serialize};

/// Official pricing product group facet schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OfficialPricingProductGroupFacet {
    /// Code field on official pricing product group facet.
    pub code: String,

    /// Count field on official pricing product group facet.
    pub count: String,

    /// Id field on official pricing product group facet.
    pub id: String,
}
