package com.sdkwork.cloudrouter.app

data class UpdateApiKeyRequest(
    val accountGroup: String? = null,
    val accountGroups: List<String>? = null,
    val chain: Map<String, Any>? = null,
    val defaultForRuntime: Boolean? = null,
    val expires: String? = null,
    val groupRoutingPolicies: List<Map<String, Any>>? = null,
    val ipLimit: String? = null,
    val isUnlimitedQuota: Boolean? = null,
    val modalities: List<String>? = null,
    val name: String? = null,
    val quota: String? = null
)
