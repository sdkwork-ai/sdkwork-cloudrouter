package com.sdkwork.cloudrouter.backend

data class OfficialPricingProductGroup(
    val availableRegions: List<OfficialPricingRegionOption>,
    val catalogKey: String? = null,
    val currencyCode: String,
    val defaultRegionCode: String,
    val groupCodes: List<String>,
    val groupKey: String,
    val priceBookCode: String,
    val priceBookVersion: String,
    val productCode: String,
    val productDisplayName: String,
    val productKind: String,
    val providerCode: String,
    val rates: List<OfficialPricingRate>,
    val regionCode: String,
    val regionFallback: Boolean,
    val resourceCode: String,
    val resourceDisplayName: String,
    val resourceType: String,
    val vendorCode: String
)
