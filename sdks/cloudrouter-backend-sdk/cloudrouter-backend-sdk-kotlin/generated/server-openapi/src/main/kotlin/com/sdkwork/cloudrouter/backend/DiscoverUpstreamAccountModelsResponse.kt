package com.sdkwork.cloudrouter.backend

data class DiscoverUpstreamAccountModelsResponse(
    val accountId: String,
    val authMethodCode: String,
    val baseUrl: String,
    val discoveredAt: String,
    val latencyMs: String,
    val models: List<String>,
    val statusCode: Int,
    val supplierCode: String,
    val supplierId: String
)
