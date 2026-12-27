package com.sdkwork.cloudrouter.backend

data class CreateUpstreamAccountMembershipInput(
    val enabled: Boolean? = null,
    val groupId: String,
    val priority: Int? = null,
    val routingWeight: Int? = null,
    val supportedModels: List<UpstreamAccountGroupModelListEntry>? = null
)
