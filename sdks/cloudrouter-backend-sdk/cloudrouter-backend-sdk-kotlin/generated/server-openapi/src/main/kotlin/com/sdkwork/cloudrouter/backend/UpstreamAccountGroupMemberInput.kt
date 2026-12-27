package com.sdkwork.cloudrouter.backend

data class UpstreamAccountGroupMemberInput(
    val accountId: String,
    val enabled: Boolean? = null,
    val priority: Int? = null,
    val routingWeight: Int? = null,
    val status: Int? = null,
    val supportedModels: List<UpstreamAccountGroupModelListEntry>? = null
)
