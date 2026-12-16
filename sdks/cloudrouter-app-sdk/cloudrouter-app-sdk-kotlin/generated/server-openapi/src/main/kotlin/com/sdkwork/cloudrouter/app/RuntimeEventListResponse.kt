package com.sdkwork.cloudrouter.app

data class RuntimeEventListResponse(
    val items: List<RuntimeEventItem>,
    val pageInfo: PageInfo
)
