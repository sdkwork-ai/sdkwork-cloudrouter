package com.sdkwork.cloudrouter.backend

data class AdminPricingRuleListResponse(
    val items: List<AdminPricingRule>,
    val pageInfo: PageInfo
)
