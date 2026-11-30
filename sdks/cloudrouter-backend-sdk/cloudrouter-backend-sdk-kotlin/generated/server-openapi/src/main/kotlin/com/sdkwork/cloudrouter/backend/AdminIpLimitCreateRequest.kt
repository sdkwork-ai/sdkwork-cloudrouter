package com.sdkwork.cloudrouter.backend

data class AdminIpLimitCreateRequest(
    val blockDuration: String,
    val rpm: Double,
    val rps: Double,
    val ruleName: String,
    val targetIp: String
)
