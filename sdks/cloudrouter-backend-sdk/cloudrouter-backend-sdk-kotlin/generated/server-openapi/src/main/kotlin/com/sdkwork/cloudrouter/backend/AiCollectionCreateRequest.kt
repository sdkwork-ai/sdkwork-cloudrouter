package com.sdkwork.cloudrouter.backend

data class AiCollectionCreateRequest(
    val categoryId: String? = null,
    val collectionKey: String? = null,
    val collectionKind: String,
    val coverRef: String? = null,
    val description: String? = null,
    val featured: Boolean? = null,
    val iconRef: String? = null,
    val items: List<AiCollectionItemInput>? = null,
    val name: String,
    val screenshotRefs: List<String>? = null,
    val sortOrder: Int? = null,
    val summary: String? = null,
    val tags: List<String>? = null,
    val visibility: String? = null
)
