package com.sdkwork.cloudrouter.backend

data class ChainPolicyInput(
    val concurrency: Map<String, Any>? = null,
    val ipAccess: Map<String, Any>? = null,
    val policyName: String? = null,
    val stages: Map<String, Any>? = null
)
