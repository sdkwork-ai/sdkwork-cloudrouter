package com.sdkwork.cloudrouter.backend

data class UpstreamRouteExplainCandidate(
    val accountGroupCode: String,
    val accountGroupId: String,
    val accountId: String,
    val apiCode: String,
    val catalogKey: String,
    val kind: String,
    val pricingPlanCode: String,
    val providerModel: String,
    val regionCode: String,
    val requestedModel: String,
    val supplierCode: String,
    val timeoutMs: String
)
