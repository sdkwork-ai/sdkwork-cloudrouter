package com.sdkwork.cloudrouter.app

data class AppRoutingAccountGroup(
    val authorized: Boolean,
    val availableAccountCount: String,
    val description: String,
    val fallbackMode: String,
    val groupCode: String,
    val groupName: String,
    val id: String,
    val memberAccountCount: String,
    val modalities: List<String>? = null,
    val resourceCodes: List<String>,
    val resourceGroupCodes: List<String>,
    val routingStrategy: String,
    val saleMultiplier: String,
    val status: String,
    val supportedModels: List<AppRoutingSupportedModelEntry>,
    val supportedVendors: List<String>,
    val tags: List<String>? = null,
    val vendorCode: String? = null
)
