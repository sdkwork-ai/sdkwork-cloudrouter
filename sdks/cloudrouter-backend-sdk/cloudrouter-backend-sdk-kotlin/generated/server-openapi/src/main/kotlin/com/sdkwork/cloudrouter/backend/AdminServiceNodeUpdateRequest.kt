package com.sdkwork.cloudrouter.backend

data class AdminServiceNodeUpdateRequest(
    val baseUrl: String? = null,
    val deploymentProfile: String? = null,
    val domain: String? = null,
    val domains: List<String>? = null,
    val ip: String? = null,
    val name: String? = null,
    val remark: String? = null
)
