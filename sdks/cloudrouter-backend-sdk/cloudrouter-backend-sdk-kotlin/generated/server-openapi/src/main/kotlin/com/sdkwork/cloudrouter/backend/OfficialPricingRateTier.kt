package com.sdkwork.cloudrouter.backend

data class OfficialPricingRateTier(
    val currencyCode: String,
    val flatAmount: String,
    val lowerBound: String,
    val tierCode: String,
    val unitPrice: String,
    val unitSize: String,
    val upperBound: String? = null
)
