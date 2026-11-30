package com.sdkwork.cloudrouter.backend

data class AdminServiceNodePage(
    val items: List<Map<String, String>>,
    val pageInfo: PageInfo
)
