package com.sdkwork.cloudrouter.backend

data class FirewallRulePage(
    val items: List<Map<String, String>>,
    val pageInfo: PageInfo
)
