package com.sdkwork.cloudrouter.backend

data class RateCardUpdateRequest(
    val effectiveFrom: String? = null,
    val effectiveTo: String? = null,
    val pricingPlanId: String,
    val priority: Int? = null,
    val status: String,
    val subjectCode: String? = null,
    val subjectId: String? = null,
    val subjectType: String
)
