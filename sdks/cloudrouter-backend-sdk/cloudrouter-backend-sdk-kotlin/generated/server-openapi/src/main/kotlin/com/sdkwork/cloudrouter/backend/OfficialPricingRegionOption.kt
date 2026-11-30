package com.sdkwork.cloudrouter.backend

data class OfficialPricingRegionOption(
    val currencyCode: String,
    val isGlobal: Boolean,
    val rateCount: Int,
    val regionCode: String
)
