package com.sdkwork.cloudrouter.app

data class CreateRuntimeEventRequest(
    val eventSource: String? = null,
    val eventType: String,
    val metadata: Map<String, String>? = null,
    val payloadJson: Map<String, String>? = null,
    val textDelta: String? = null
)
