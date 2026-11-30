package com.sdkwork.cloudrouter.backend

data class AdminStorageQuotaPolicyListResponse(
    val items: List<AdminStorageQuotaPolicy>,
    val pageInfo: PageInfo
)
