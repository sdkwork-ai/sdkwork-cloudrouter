package com.sdkwork.cloudrouter.backend

data class UpstreamAccountVerification(
    val accountId: String,
    val credentialId: String,
    val endpointId: String,
    val id: String,
    val latencyMs: String,
    val message: String,
    val statusCode: Int,
    val success: Boolean,
    val supplierCode: String,
    val verifiedAt: String
)
