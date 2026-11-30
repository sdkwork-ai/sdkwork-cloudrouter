package com.sdkwork.cloudrouter.backend

data class OfficialPricingProductCatalogResponse(
    val groups: List<OfficialPricingProductGroupFacet>,
    val items: List<OfficialPricingProductGroup>,
    val pageInfo: PageInfo,
    val regions: List<OfficialPricingProductRegionFacet>,
    val vendors: List<OfficialPricingProductVendorFacet>
)
