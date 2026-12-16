package com.sdkwork.cloudrouter.app

data class AppApiKeyItem(
    val accountGroup: String,
    val accountGroupName: String,
    val accountGroups: List<String>,
    val created: String,
    val defaultForRuntime: Boolean,
    val expires: String,
    val groupBindings: List<Map<String, Any>>? = null,
    val id: String,
    val ipLimit: String,
    val maskedKey: String,
    val modalities: List<String>,
    val name: String,
    val quota: String,
    val rate: String? = null,
    val rawKey: String? = null,
    val status: String,
    val usedQuota: String
)
