package com.sdkwork.cloudrouter.app

data class AppApiKeyListResponse(
    val items: List<AppApiKeyItem>,
    val pageInfo: PageInfo
)
