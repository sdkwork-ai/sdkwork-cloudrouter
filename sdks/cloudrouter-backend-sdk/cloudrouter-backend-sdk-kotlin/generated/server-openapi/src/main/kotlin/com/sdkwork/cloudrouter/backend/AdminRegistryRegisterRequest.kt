package com.sdkwork.cloudrouter.backend

data class AdminRegistryRegisterRequest(
    val endpoint: String,
    val instanceId: String,
    val leaseTtlSeconds: Int? = null,
    val metadata: Map<String, String>? = null,
    val priority: Int? = null,
    val region: String? = null,
    val serviceName: String,
    val version: String? = null,
    val weight: Int? = null,
    val zone: String? = null
)
