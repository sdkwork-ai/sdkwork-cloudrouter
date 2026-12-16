package com.sdkwork.cloudrouter.app

data class DashboardOverviewSummary(
    val audioRequests: String,
    val availableCredits: Double,
    val errorCount: String,
    val imageRequests: String,
    val musicRequests: String,
    val requestCount: String,
    val rpm: Double,
    val totalRequestCount: String,
    val totalUsedCredits: Double,
    val tpm: Double,
    val usedCredits: Double,
    val videoRequests: String
)
