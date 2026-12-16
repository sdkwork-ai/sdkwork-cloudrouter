package com.sdkwork.cloudrouter.backend

data class ReactivateUpstreamAccountCredentialRequest(
    val credentialName: String,
    val priority: Int? = null
)
