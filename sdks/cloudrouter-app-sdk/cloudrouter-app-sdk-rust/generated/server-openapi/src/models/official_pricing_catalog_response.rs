use serde::{Deserialize, Serialize};

use crate::models::{OfficialPricingGroupFacet, OfficialPricingMeterFacet, OfficialPricingRate, OfficialPricingRegionFacet, OfficialPricingValueFacet, PageInfo};

/// Official pricing catalog response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OfficialPricingCatalogResponse {
    /// Currencies field on official pricing catalog response.
    pub currencies: Vec<OfficialPricingValueFacet>,

    /// Groups field on official pricing catalog response.
    pub groups: Vec<OfficialPricingGroupFacet>,

    /// Items field on official pricing catalog response.
    pub items: Vec<OfficialPricingRate>,

    /// Meters field on official pricing catalog response.
    pub meters: Vec<OfficialPricingMeterFacet>,

    /// Page info field on official pricing catalog response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,

    /// Regions field on official pricing catalog response.
    pub regions: Vec<OfficialPricingRegionFacet>,

    /// Vendors field on official pricing catalog response.
    pub vendors: Vec<OfficialPricingValueFacet>,
}
