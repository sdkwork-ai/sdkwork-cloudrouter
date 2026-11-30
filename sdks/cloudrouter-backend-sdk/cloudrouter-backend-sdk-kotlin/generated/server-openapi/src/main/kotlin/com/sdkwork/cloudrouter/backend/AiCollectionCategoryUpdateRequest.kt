package com.sdkwork.cloudrouter.backend

data class AiCollectionCategoryUpdateRequest(
    val description: String? = null,
    val iconRef: String? = null,
    val name: String? = null,
    val parentId: String? = null,
    val sortOrder: Int? = null,
    val status: String? = null
)
