package com.sdkwork.cloudrouter.backend

data class AiCollectionCategoryCreateRequest(
    val categoryCode: String,
    val collectionKind: String,
    val description: String? = null,
    val iconRef: String? = null,
    val name: String,
    val parentId: String? = null,
    val sortOrder: Int? = null,
    val status: String? = null
)
