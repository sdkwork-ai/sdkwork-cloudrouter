package com.sdkwork.cloudrouter.backend

data class UpstreamAccountGroup(
    val costMultiplier: String,
    val description: String,
    val environment: Int,
    val fallbackMode: String,
    val groupCode: String,
    val groupName: String,
    val groupNameI18n: String? = null,
    val groupType: String,
    val id: String,
    val isDefault: Boolean,
    val modalities: List<String>? = null,
    val modelBlacklist: List<UpstreamAccountGroupModelListEntry>? = null,
    val modelWhitelist: List<UpstreamAccountGroupModelListEntry>? = null,
    val priority: Int,
    val routingStrategy: String,
    val saleMultiplier: String,
    val status: Int,
    val tags: List<String>? = null,
    val updatedAt: String,
    val uuid: String,
    val vendorCode: String? = null,
    val version: String
)
