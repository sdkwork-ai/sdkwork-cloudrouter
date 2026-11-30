package com.sdkwork.cloudrouter.backend

data class CreateUpstreamAccountGroupRequest(
    val costMultiplier: String? = null,
    val description: String? = null,
    val environment: Int? = null,
    val fallbackMode: String? = null,
    val groupCode: String? = null,
    val groupName: String,
    val groupType: String? = null,
    val modalities: List<String>? = null,
    val modelBlacklist: List<Map<String, Any>>? = null,
    val modelWhitelist: List<Map<String, Any>>? = null,
    val priority: Int? = null,
    val routingStrategy: String? = null,
    val saleMultiplier: String? = null,
    val status: Int? = null,
    val tags: List<String>? = null,
    val vendorCode: String? = null
)
