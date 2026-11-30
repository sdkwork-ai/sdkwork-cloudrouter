use serde::{Deserialize, Serialize};

/// Official pricing product vendor facet schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OfficialPricingProductVendorFacet {
    /// Code field on official pricing product vendor facet.
    pub code: String,

    /// Count field on official pricing product vendor facet.
    pub count: String,

    /// Id field on official pricing product vendor facet.
    pub id: String,
}
