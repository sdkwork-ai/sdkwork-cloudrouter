package com.sdkwork.cloudrouter.backend

data class PricingPlanCreateRequest(
    val basePriceSide: String,
    val chargeMode: String? = null,
    val currencyCode: String,
    val effectiveFrom: String? = null,
    val effectiveTo: String? = null,
    val minimumChargeAmount: String,
    val planCode: String,
    val planName: String,
    val roundingMode: String,
    val settlementMode: String? = null,
    val status: String
)
