package com.sdkwork.cloudrouter.backend

data class RechargeSettingsUpdateRequest(
    val baseCurrencyCode: String,
    val basePointsPerCny: String,
    val currencyToCnyRates: Map<String, String>
)
