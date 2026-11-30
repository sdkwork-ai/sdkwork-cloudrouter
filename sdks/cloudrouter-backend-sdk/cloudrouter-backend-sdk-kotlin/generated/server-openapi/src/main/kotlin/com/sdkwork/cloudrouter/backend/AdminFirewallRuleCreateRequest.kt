package com.sdkwork.cloudrouter.backend

data class AdminFirewallRuleCreateRequest(
    val reason: String,
    val type: String,
    val value_: String
)
