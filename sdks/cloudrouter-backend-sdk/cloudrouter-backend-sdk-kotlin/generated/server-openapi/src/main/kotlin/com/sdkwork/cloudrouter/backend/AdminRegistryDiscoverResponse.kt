package com.sdkwork.cloudrouter.backend

data class AdminRegistryDiscoverResponse(
    val serviceName: String,
    val targets: List<Map<String, Any>>
)
