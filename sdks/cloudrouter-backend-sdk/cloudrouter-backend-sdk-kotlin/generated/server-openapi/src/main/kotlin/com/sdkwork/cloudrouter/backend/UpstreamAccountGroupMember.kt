package com.sdkwork.cloudrouter.backend

data class UpstreamAccountGroupMember(
    val accountCode: String,
    val accountId: String,
    val accountName: String,
    val enabled: Boolean,
    val id: String,
    val priority: Int,
    val routingWeight: Int,
    val status: Int,
    val supportedModels: List<UpstreamAccountGroupModelListEntry>
)
