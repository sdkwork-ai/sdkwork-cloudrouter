package com.sdkwork.cloudrouter.app

data class SettlementsDashboardSnapshot(
    val bills: List<SettlementBill>,
    val chartData: List<SettlementChartPoint>
)
