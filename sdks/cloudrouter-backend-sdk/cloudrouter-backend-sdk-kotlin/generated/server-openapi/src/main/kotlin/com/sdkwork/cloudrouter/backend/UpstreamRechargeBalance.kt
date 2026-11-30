package com.sdkwork.cloudrouter.backend

data class UpstreamRechargeBalance(
    val amount: String,
    val checkedAt: String,
    val currencyCode: String,
    val frozen: String,
    val unit: String
)
