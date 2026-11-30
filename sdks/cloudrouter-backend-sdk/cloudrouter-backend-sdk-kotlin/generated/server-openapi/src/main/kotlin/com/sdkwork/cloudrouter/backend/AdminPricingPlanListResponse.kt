package com.sdkwork.cloudrouter.backend

data class AdminPricingPlanListResponse(
    val items: List<AdminPricingPlan>,
    val pageInfo: PageInfo
)
