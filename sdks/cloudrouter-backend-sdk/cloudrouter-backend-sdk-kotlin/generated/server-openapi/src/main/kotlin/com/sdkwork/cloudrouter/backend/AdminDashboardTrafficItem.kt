package com.sdkwork.cloudrouter.backend

data class AdminDashboardTrafficItem(
    val cost: Double,
    val requests: Double,
    val time: String,
    val tokens: Double
)
