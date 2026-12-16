package com.sdkwork.cloudrouter.backend

data class CreateUpstreamAccountGroupTagRequest(
    val colorToken: String? = null,
    val labelI18n: Map<String, String>,
    val sortOrder: Int? = null,
    val status: Int? = null,
    val tagCode: String
)
