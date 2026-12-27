package com.sdkwork.cloudrouter.backend

data class AdminRegistryRegistration(
    val endpoint: String,
    val expiresAtMs: Int,
    val instanceId: String,
    val leaseId: String
)
