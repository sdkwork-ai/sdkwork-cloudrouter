package com.sdkwork.cloudrouter.open

data class AnthropicErrorEnvelope(
    val error: Map<String, String>,
    val requestId: String,
    val type: String
)
