package com.sdkwork.cloudrouter.open

data class KlingImageToVideoRequest(
    val aspectRatio: String? = null,
    val callbackUrl: String? = null,
    val cfgScale: Double? = null,
    val duration: Int? = null,
    val image: String,
    val imageTail: String? = null,
    val mode: String? = null,
    val model: String? = null,
    val negativePrompt: String? = null,
    val prompt: String? = null
)
