package com.sdkwork.cloudrouter.backend

data class TokenLimitRulePage(
    val items: List<Map<String, String>>,
    val pageInfo: PageInfo
)
