package com.sdkwork.cloudrouter.app

data class RuntimeEventItem(
    val createdAt: String,
    val eventNo: String,
    val eventSource: String,
    val eventType: String,
    val id: String,
    val invocationId: String,
    val payloadJson: Map<String, String>,
    val textDelta: String
)
