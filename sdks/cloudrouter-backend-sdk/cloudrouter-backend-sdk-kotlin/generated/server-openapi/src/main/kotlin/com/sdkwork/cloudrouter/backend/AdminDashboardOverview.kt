package com.sdkwork.cloudrouter.backend

data class AdminDashboardOverview(
    val activeUsers: String,
    val modelDistribution: List<AdminDashboardPieChartItem>,
    val multimodal: List<AdminDashboardPieChartItem>,
    val recentUsage: List<AdminDashboardRecentUsageItem>,
    val traffic: List<AdminDashboardTrafficItem>,
    val userConsumption: List<AdminDashboardPieChartItem>
)
