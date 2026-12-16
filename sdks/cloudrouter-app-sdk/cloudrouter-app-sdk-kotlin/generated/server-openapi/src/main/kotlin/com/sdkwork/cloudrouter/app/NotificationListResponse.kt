package com.sdkwork.cloudrouter.app

data class NotificationListResponse(
    val items: List<NotificationItem>,
    val pageInfo: PageInfo
)
