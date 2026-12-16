package com.sdkwork.cloudrouter.backend

data class UpstreamAccountGroupInitializationPreviewRequest(
    val existingModels: List<Map<String, Any>>? = null,
    val groupType: String? = null,
    val vendorCodes: List<String>
)
