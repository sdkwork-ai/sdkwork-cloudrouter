package com.sdkwork.cloudrouter.backend

data class TokenLimitRuleItem(
    val burst: Double,
    val id: String,
    val keyPrefix: String,
    val rpd: Double,
    val rps: Double,
    val status: String,
    val user: String
)
