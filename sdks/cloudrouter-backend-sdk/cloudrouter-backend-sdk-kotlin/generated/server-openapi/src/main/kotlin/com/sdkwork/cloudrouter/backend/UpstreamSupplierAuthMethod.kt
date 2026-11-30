package com.sdkwork.cloudrouter.backend

data class UpstreamSupplierAuthMethod(
    val authMethodCode: String,
    val authMethodName: String,
    val authType: String,
    val configSchema: Map<String, String>,
    val id: String,
    val priority: Int,
    val runtimeAuthConfig: Map<String, Any>,
    val status: Int
)
