package com.sdkwork.cloudrouter.backend

data class ExplainUpstreamAccountGroupRouteRequest(
    val apiCode: String? = null,
    val apiKeyId: String,
    val billingMeter: String? = null,
    val capability: String? = null,
    val catalogKey: String? = null,
    val model: String? = null,
    val resourceCode: String,
    val routeKey: String? = null
)
