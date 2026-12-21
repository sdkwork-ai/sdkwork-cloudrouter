package com.sdkwork.cloudrouter.open

data class OpenAiRechargeOptions(
    val agreement: String,
    val currencyCode: String,
    val customAmountSupported: Boolean,
    val items: List<OpenAiRechargeOption>,
    val maxAmount: String? = null,
    val minAmount: String? = null,
    val pointsUnit: String
)
