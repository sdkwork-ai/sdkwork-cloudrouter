package com.sdkwork.cloudrouter.app

data class CreateRuntimeArtifactRequest(
    val artifactType: String,
    val contentJson: Map<String, String>? = null,
    val contentText: String? = null,
    val metadata: Map<String, String>? = null,
    val mimeType: String? = null,
    val name: String? = null,
    val resource: MediaResource? = null,
    val sha256: String? = null,
    val sizeBytes: String? = null,
    val storageKey: String? = null
)
