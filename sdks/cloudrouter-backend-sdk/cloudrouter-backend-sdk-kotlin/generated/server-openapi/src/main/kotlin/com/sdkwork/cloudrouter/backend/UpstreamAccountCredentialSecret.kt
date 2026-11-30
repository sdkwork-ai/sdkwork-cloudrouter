package com.sdkwork.cloudrouter.backend

data class UpstreamAccountCredentialSecret(
    val accountId: String,
    val authMethodCode: String,
    val credentialName: String,
    val credentialVersion: String,
    val id: String,
    val isActive: Boolean,
    val maskedLabel: String,
    val secret: String,
    val status: Int
)
