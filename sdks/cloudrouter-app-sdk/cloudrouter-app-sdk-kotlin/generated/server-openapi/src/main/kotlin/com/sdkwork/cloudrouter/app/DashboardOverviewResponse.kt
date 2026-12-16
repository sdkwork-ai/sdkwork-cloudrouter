package com.sdkwork.cloudrouter.app

data class DashboardOverviewResponse(
    val announcements: List<DashboardAnnouncement>,
    val chartData: List<DashboardChartPoint>,
    val configurationDomains: List<DashboardConfigurationDomain>? = null,
    val modalityDistribution: List<DashboardModalityDistribution>,
    val multimodalSparkline: List<DashboardSparklinePoint>,
    val performanceSparkline: List<DashboardSparklinePoint>,
    val requestSparkline: List<DashboardSparklinePoint>,
    val summary: DashboardOverviewSummary,
    val topModels: List<DashboardTopModel>,
    val warnings: List<String>
)
