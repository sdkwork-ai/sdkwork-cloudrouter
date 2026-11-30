package com.sdkwork.cloudrouter.backend

data class PricingDefaultRegionCreateRequest(
    val catalogKey: String,
    val currencyCode: String,
    val defaultRegionCode: String,
    val description: String? = null,
    val effectiveFrom: String? = null,
    val effectiveTo: String? = null,
    val productCode: String,
    val providerCode: String? = null,
    val resourceCode: String? = null,
    val vendorCode: String
)
