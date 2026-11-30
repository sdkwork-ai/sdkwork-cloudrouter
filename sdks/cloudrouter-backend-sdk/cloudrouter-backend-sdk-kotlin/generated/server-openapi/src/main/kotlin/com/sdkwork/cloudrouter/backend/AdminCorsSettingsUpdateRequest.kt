package com.sdkwork.cloudrouter.backend

data class AdminCorsSettingsUpdateRequest(
    val clearEnvironmentOverride: Boolean? = null,
    val defaults: Map<String, Any>,
    val environment: String? = null,
    val environmentOverride: Map<String, Any>? = null,
    val expectedVersion: String? = null
)
