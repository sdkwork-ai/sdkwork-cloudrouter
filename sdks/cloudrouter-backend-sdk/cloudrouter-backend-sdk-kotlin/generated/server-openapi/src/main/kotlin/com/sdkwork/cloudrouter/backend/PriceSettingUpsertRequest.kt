package com.sdkwork.cloudrouter.backend

data class PriceSettingUpsertRequest(
    val effectiveFrom: String? = null,
    val effectiveTo: String? = null,
    val formulaMode: String,
    val markupAmount: String? = null,
    val multiplier: String? = null,
    val officialRateCode: String,
    val pricingPlanId: String,
    val priority: String? = null,
    val ruleId: String? = null,
    val schedule: Map<String, Any>? = null,
    val status: String? = null,
    val unitPriceOverride: String? = null
)
