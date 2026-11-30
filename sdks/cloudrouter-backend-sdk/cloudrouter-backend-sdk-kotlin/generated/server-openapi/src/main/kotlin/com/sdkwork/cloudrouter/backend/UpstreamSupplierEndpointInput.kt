package com.sdkwork.cloudrouter.backend

data class UpstreamSupplierEndpointInput(
    val baseUrl: String,
    val endpointCode: String,
    val endpointName: String,
    val environment: Int? = null,
    val priority: Int? = null,
    val protocolCode: String? = null,
    val regionCode: String? = null,
    val routingWeight: Int? = null,
    val status: Int? = null,
    val timeoutMs: Int? = null,
    val vendorCodes: List<String>
)
