package com.sdkwork.cloudrouter.app

data class CreateApiKeyRequest(
    val accountGroup: String? = null,
    val accountGroups: List<String>? = null,
    val chain: Map<String, Any>? = null,
    val defaultForRuntime: Boolean? = null,
    val expires: String,
    val groupRoutingPolicies: List<Map<String, Any>>? = null,
    val ipLimit: String,
    val isUnlimitedQuota: Boolean,
    val modalities: List<String>,
    val name: String,
    val quota: String
)
