package com.sdkwork.cloudrouter.open

data class OpenAiRechargeOption(
    val bonusPoints: Int,
    val currencyCode: String,
    val grantAmount: Int,
    val label: String,
    val packageId: String,
    val points: Int,
    val priceAmount: String,
    val recommended: Boolean
)
