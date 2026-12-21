package com.sdkwork.cloudrouter.open

data class OpenAiRechargeBalance(
    val amount: String,
    val checkedAt: String,
    val currencyCode: String,
    val frozen: String,
    val unit: String
)
