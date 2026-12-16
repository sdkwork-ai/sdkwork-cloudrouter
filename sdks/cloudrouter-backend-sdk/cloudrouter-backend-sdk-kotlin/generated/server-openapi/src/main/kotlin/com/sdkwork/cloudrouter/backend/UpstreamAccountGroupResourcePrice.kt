package com.sdkwork.cloudrouter.backend

data class UpstreamAccountGroupResourcePrice(
    val accountGroupCodeSnapshot: String,
    val accountGroupId: String,
    val billingSchedule: UpstreamAccountGroupBillingSchedule? = null,
    val catalogKey: String,
    val currencyCode: String,
    val effectiveFrom: String,
    val effectiveTo: String,
    val id: String,
    val markupAmount: String,
    val meterCode: String,
    val multiplier: String,
    val operationCode: String,
    val priceMode: String,
    val providerCode: String,
    val regionCode: String,
    val resourceType: String,
    val status: Int,
    val unitPriceOverride: String,
    val uuid: String
)
