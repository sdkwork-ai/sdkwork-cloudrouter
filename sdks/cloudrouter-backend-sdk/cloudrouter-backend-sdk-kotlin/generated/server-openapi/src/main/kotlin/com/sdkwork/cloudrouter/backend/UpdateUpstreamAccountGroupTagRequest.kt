package com.sdkwork.cloudrouter.backend

data class UpdateUpstreamAccountGroupTagRequest(
    val colorToken: String? = null,
    val labelI18n: Map<String, String>? = null,
    val sortOrder: Int? = null,
    val status: Int? = null,
    val tagCode: String? = null
)
