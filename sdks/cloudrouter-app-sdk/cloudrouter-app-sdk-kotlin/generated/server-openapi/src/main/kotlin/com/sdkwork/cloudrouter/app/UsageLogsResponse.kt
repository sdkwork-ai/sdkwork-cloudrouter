package com.sdkwork.cloudrouter.app

data class UsageLogsResponse(
    val items: List<UsageLogItem>,
    val pageInfo: PageInfo
)
