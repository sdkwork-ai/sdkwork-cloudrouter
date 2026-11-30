package com.sdkwork.cloudrouter.backend

data class AdminCorsSettingsResponse(
    val appliedAt: String? = null,
    val cacheTtlSeconds: Int,
    val defaults: Map<String, Any>,
    val deployment: Map<String, Any>,
    val effective: Map<String, Any>,
    val environment: String,
    val environmentOptions: List<String>,
    val environmentOverride: Map<String, Any>? = null,
    val origins: List<Map<String, Any>>,
    val productionLike: Boolean,
    val version: String
)
