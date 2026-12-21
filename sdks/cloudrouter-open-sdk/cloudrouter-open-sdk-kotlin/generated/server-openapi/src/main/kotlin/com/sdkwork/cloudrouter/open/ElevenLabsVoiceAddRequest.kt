package com.sdkwork.cloudrouter.open

data class ElevenLabsVoiceAddRequest(
    val description: String? = null,
    val files: List<String>,
    val labels: Map<String, String>? = null,
    val name: String,
    val removeBackgroundNoise: Boolean? = null
)
