package com.sdkwork.cloudrouter.backend

data class UpstreamResourceEntitlement(
    val grantType: String,
    val id: String,
    val priority: Int,
    val resourceCode: String,
    val resourceGroupCode: String,
    val status: Int
)
