package com.sdkwork.cloudrouter.backend

data class VerifyUpstreamAccountRequest(
    val credentialId: String? = null,
    val endpointId: String? = null,
    val timeoutMs: Int? = null
)
