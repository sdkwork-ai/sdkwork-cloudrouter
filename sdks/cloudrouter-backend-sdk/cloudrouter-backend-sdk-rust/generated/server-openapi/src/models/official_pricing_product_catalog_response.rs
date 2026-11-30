use serde::{Deserialize, Serialize};

use crate::models::{OfficialPricingProductGroup, OfficialPricingProductGroupFacet, OfficialPricingProductRegionFacet, OfficialPricingProductVendorFacet, PageInfo};

/// Official pricing product catalog response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OfficialPricingProductCatalogResponse {
    /// Groups field on official pricing product catalog response.
    pub groups: Vec<OfficialPricingProductGroupFacet>,

    /// Items field on official pricing product catalog response.
    pub items: Vec<OfficialPricingProductGroup>,

    /// Page info field on official pricing product catalog response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,

    /// Regions field on official pricing product catalog response.
    pub regions: Vec<OfficialPricingProductRegionFacet>,

    /// Vendors field on official pricing product catalog response.
    pub vendors: Vec<OfficialPricingProductVendorFacet>,
}
