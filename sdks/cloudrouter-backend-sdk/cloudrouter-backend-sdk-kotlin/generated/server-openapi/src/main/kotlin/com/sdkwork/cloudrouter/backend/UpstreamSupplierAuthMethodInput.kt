package com.sdkwork.cloudrouter.backend

data class UpstreamSupplierAuthMethodInput(
    val authMethodCode: String,
    val authMethodName: String,
    val authType: String,
    val configSchema: Map<String, String>,
    val priority: Int? = null,
    val runtimeAuthConfig: Map<String, Any>,
    val status: Int? = null
)
