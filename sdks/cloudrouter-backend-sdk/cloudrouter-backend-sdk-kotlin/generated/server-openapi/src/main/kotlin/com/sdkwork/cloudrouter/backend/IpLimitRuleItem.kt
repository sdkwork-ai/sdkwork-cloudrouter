package com.sdkwork.cloudrouter.backend

data class IpLimitRuleItem(
    val blockDuration: String,
    val id: String,
    val rpm: Double,
    val rps: Double,
    val ruleName: String,
    val status: String,
    val targetIp: String
)
