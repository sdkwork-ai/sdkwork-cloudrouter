package com.sdkwork.cloudrouter.backend

data class DiscoverUpstreamAccountModelsRequest(
    val accountId: String? = null,
    val apiKey: String? = null,
    val authMethodCode: String,
    val baseUrl: String,
    val supplierId: String,
    val timeoutMs: Int? = null
)
