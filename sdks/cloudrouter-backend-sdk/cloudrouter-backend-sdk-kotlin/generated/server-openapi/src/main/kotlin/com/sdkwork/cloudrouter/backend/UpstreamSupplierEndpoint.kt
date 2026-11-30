package com.sdkwork.cloudrouter.backend

data class UpstreamSupplierEndpoint(
    val baseUrl: String,
    val endpointCode: String,
    val endpointName: String,
    val environment: Int,
    val healthStatus: Int,
    val id: String,
    val priority: Int,
    val protocolCode: String,
    val regionCode: String,
    val routingWeight: Int,
    val status: Int,
    val timeoutMs: Int,
    val vendorCodes: List<String>
)
