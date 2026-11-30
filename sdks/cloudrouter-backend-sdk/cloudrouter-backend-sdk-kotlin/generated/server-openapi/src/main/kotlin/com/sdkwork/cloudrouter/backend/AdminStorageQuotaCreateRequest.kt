package com.sdkwork.cloudrouter.backend

data class AdminStorageQuotaCreateRequest(
    val enforcement: String? = null,
    val quotaLimitBytes: String,
    val scopeId: String,
    val scopeType: String,
    val singleFileLimitBytes: String? = null
)
