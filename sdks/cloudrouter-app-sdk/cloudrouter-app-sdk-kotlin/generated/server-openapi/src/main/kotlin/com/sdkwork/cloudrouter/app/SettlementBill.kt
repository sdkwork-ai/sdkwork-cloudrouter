package com.sdkwork.cloudrouter.app

data class SettlementBill(
    val endDate: String,
    val id: String,
    val period: String,
    val startDate: String,
    val status: String,
    val totalCost: String,
    val totalTokens: String
)
