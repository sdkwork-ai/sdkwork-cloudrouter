package com.sdkwork.cloudrouter.backend

data class AdminStorageQuotaPolicy(
    val createdAt: String,
    val enforcement: String,
    val id: String,
    val quotaLimitBytes: String,
    val scopeId: String,
    val scopeType: String,
    val singleFileLimitBytes: String,
    val status: String,
    val updatedAt: String,
    val usedBytes: String
)
