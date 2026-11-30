package com.sdkwork.cloudrouter.backend

data class AdminExchangeRuleListResponse(
    val items: List<AdminExchangeRule>,
    val pageInfo: PageInfo
)
