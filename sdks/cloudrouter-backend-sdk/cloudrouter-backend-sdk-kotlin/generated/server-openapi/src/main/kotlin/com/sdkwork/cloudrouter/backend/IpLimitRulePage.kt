package com.sdkwork.cloudrouter.backend

data class IpLimitRulePage(
    val items: List<Map<String, String>>,
    val pageInfo: PageInfo
)
