package com.sdkwork.cloudrouter.backend

data class AdminRechargeSettings(
    val baseCurrencyCode: String,
    val basePointsPerCny: String,
    val currencyToCnyRates: Map<String, String>
)
