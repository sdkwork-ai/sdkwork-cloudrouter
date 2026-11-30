package com.sdkwork.cloudrouter.backend

data class CreateUpstreamAccountCredentialRequest(
    val credentialName: String,
    val expiresAt: String? = null,
    val priority: Int? = null,
    val secret: String
)
