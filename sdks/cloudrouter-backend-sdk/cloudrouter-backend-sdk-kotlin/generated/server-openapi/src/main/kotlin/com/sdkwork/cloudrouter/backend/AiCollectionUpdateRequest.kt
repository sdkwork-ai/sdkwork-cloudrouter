package com.sdkwork.cloudrouter.backend

data class AiCollectionUpdateRequest(
    val categoryId: String? = null,
    val coverRef: String? = null,
    val description: String? = null,
    val featured: Boolean? = null,
    val iconRef: String? = null,
    val name: String? = null,
    val screenshotRefs: List<String>? = null,
    val sortOrder: Int? = null,
    val status: String? = null,
    val summary: String? = null,
    val tags: List<String>? = null,
    val visibility: String? = null
)
