package com.sdkwork.cloudrouter.backend

data class AdminStorageReconciliationRunListResponse(
    val items: List<AdminStorageReconciliationRun>,
    val pageInfo: PageInfo
)
