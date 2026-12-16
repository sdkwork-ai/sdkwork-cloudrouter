package com.sdkwork.cloudrouter.app

data class AppRoutingUsageSnapshot(
    val chartData: List<AppRoutingUsageData>,
    val modelStats: List<AppRoutingModelStats>
)
