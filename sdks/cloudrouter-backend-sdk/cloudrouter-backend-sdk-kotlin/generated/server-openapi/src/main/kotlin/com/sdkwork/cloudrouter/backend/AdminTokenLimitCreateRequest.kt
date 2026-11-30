package com.sdkwork.cloudrouter.backend

data class AdminTokenLimitCreateRequest(
    val burst: Double,
    val keyPrefix: String,
    val rpd: Double,
    val rps: Double,
    val user: String
)
