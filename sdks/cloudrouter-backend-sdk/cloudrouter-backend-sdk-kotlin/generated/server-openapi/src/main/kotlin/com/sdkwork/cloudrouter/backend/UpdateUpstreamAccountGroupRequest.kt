package com.sdkwork.cloudrouter.backend

data class UpdateUpstreamAccountGroupRequest(
    val billingSchedule: UpstreamAccountGroupBillingSchedule? = null,
    val description: String? = null,
    val environment: Int? = null,
    val fallbackMode: String? = null,
    val groupName: String? = null,
    val groupType: String? = null,
    val isDefault: Boolean? = null,
    val modalities: List<String>? = null,
    val modelBlacklist: List<Map<String, Any>>? = null,
    val modelWhitelist: List<Map<String, Any>>? = null,
    val priority: Int? = null,
    val routingStrategy: String? = null,
    val saleMultiplier: String? = null,
    val status: Int? = null,
    val supportedModels: List<Map<String, Any>>? = null,
    val supportedVendors: List<String>? = null,
    val tags: List<String>? = null
)
