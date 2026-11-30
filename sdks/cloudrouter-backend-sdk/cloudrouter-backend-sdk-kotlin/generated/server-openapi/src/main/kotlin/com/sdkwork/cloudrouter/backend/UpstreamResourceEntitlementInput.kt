package com.sdkwork.cloudrouter.backend

data class UpstreamResourceEntitlementInput(
    val grantType: String? = null,
    val priority: Int? = null,
    val resourceCode: String? = null,
    val resourceGroupCode: String? = null,
    val status: Int? = null
)
