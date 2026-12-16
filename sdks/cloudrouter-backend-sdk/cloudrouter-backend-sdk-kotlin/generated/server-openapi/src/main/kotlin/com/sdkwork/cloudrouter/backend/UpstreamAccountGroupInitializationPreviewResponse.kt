package com.sdkwork.cloudrouter.backend

data class UpstreamAccountGroupInitializationPreviewResponse(
    val models: List<UpstreamAccountGroupModelListEntry>,
    val vendors: List<String>
)
