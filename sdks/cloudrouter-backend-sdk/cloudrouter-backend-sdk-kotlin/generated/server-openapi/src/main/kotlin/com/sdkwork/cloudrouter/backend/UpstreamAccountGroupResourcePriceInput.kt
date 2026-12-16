package com.sdkwork.cloudrouter.backend

data class UpstreamAccountGroupResourcePriceInput(
    val billingSchedule: UpstreamAccountGroupBillingSchedule? = null,
    val catalogKey: String? = null,
    val currencyCode: String? = null,
    val effectiveFrom: String? = null,
    val effectiveTo: String? = null,
    val id: String? = null,
    val markupAmount: String? = null,
    val meterCode: String? = null,
    val multiplier: String? = null,
    val operationCode: String? = null,
    val priceMode: String? = null,
    val providerCode: String? = null,
    val regionCode: String? = null,
    val resourceType: String? = null,
    val unitPriceOverride: String? = null
)
