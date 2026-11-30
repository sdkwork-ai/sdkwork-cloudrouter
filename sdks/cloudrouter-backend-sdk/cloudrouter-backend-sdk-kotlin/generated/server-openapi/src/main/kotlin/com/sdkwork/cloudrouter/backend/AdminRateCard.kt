package com.sdkwork.cloudrouter.backend

data class AdminRateCard(
    val createdAt: String? = null,
    val effectiveFrom: String? = null,
    val effectiveTo: String? = null,
    val id: String,
    val planCode: String? = null,
    val planName: String? = null,
    val pricingPlanId: String,
    val priority: Int? = null,
    val status: String,
    val subjectCode: String? = null,
    val subjectId: String? = null,
    val subjectType: String,
    val updatedAt: String? = null
)
