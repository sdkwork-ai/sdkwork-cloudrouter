package com.sdkwork.cloudrouter.backend

data class AdminRecordSummary(
    val cacheReadTokens: String,
    val costs: List<AdminRecordCurrencyAmount>,
    val enterpriseOrderId: String? = null,
    val firstRequestAt: String? = null,
    val inputTokens: String,
    val lastRequestAt: String? = null,
    val outputTokens: String,
    val points: String,
    val requestCount: String,
    val resolvedSeatRequestCount: String,
    val seatId: String,
    val totalTokens: String,
    val unresolvedSeatRequestCount: String
)
