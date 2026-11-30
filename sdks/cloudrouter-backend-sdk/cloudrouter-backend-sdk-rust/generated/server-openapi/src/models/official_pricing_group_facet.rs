use serde::{Deserialize, Serialize};

/// Official pricing group facet schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OfficialPricingGroupFacet {
    /// Code field on official pricing group facet.
    pub code: String,

    /// Count field on official pricing group facet.
    pub count: String,

    /// Id field on official pricing group facet.
    pub id: String,
}
