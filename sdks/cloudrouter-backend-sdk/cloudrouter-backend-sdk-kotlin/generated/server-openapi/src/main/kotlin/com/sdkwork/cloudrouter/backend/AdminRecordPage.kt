package com.sdkwork.cloudrouter.backend

data class AdminRecordPage(
    val items: List<AdminRecordLogItem>,
    val pageInfo: PageInfo
)
