package com.sdkwork.cloudrouter.backend

data class AdminStorageUsageListResponse(
    val items: List<AdminStorageUsage>,
    val pageInfo: PageInfo
)
