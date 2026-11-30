package com.sdkwork.cloudrouter.backend

data class UpstreamAccountCredential(
    val authMethodCode: String,
    val credentialName: String,
    val credentialVersion: String,
    val expiresAt: String,
    val id: String,
    val isActive: Boolean,
    val lastRotatedAt: String,
    val lastUsedAt: String,
    val lastVerifiedAt: String,
    val maskedLabel: String,
    val priority: Int,
    val status: Int
)
