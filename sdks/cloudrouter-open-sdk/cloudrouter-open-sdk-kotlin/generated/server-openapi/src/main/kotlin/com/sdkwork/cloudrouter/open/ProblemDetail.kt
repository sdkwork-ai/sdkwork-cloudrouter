package com.sdkwork.cloudrouter.open

data class ProblemDetail(
    val code: Int,
    val detail: String,
    val i18nKey: String? = null,
    val status: Int,
    val title: String,
    val traceId: String
)
