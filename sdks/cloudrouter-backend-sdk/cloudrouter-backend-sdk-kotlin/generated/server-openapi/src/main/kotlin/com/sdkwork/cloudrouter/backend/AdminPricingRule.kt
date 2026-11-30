package com.sdkwork.cloudrouter.backend

data class AdminPricingRule(
    val catalogKey: String? = null,
    val conditions: List<Map<String, Any>>? = null,
    val createdAt: String? = null,
    val effectiveFrom: String? = null,
    val effectiveTo: String? = null,
    val formulaMode: String,
    val id: String,
    val markupAmount: String? = null,
    val meterCode: String? = null,
    val multiplier: String? = null,
    val operationCode: String? = null,
    val planCode: String? = null,
    val pricingPlanId: String,
    val priority: Int? = null,
    val productCode: String? = null,
    val providerCode: String? = null,
    val regionCode: String? = null,
    val ruleCode: String,
    val schedule: Map<String, Any>? = null,
    val status: String,
    val unitPriceOverride: String? = null,
    val updatedAt: String? = null
)
