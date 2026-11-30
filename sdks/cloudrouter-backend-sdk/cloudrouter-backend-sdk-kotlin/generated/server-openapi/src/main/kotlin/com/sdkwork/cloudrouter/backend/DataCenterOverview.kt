package com.sdkwork.cloudrouter.backend

data class DataCenterOverview(
    val pendingExports: String,
    val sources: String,
    val successRate: String,
    val tables: String,
    val todayInstances: String
)
