package com.sdkwork.cloudrouter.backend

data class AdminRechargeRecord(
    val amount: String,
    val id: String,
    val method: String,
    val status: String,
    val time: String,
    val tradeNo: String,
    val usdCredited: String,
    val user: String,
    val userId: String
)
