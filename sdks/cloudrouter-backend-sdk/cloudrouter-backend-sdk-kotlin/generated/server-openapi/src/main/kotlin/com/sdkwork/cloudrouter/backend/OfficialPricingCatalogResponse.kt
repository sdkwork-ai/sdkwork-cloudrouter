package com.sdkwork.cloudrouter.backend

data class OfficialPricingCatalogResponse(
    val currencies: List<OfficialPricingValueFacet>,
    val groups: List<OfficialPricingGroupFacet>,
    val items: List<OfficialPricingRate>,
    val meters: List<OfficialPricingMeterFacet>,
    val pageInfo: PageInfo,
    val regions: List<OfficialPricingRegionFacet>,
    val vendors: List<OfficialPricingValueFacet>
)
