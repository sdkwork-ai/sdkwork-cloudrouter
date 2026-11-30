package com.sdkwork.cloudrouter.backend

data class MonitorPerformancePage(
    val items: List<Map<String, String>>,
    val pageInfo: PageInfo
)
