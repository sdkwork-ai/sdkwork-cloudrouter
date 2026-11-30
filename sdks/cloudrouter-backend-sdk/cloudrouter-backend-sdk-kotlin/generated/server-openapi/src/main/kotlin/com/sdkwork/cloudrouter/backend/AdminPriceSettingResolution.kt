package com.sdkwork.cloudrouter.backend

data class AdminPriceSettingResolution(
    val currencyCode: String,
    val official: AdminOfficialRateAnchor,
    val pricingPlanCode: String,
    val pricingPlanId: String,
    val regionCode: String,
    val regionFallback: Boolean,
    val resolvedUnitPrice: String,
    val rule: AdminPricingRule? = null,
    val source: String
)
