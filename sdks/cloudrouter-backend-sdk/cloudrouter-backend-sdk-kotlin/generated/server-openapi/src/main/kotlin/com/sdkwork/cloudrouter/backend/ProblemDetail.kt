package com.sdkwork.cloudrouter.backend

data class ProblemDetail(
    val code: Int,
    val detail: String? = null,
    val errors: List<FieldError>? = null,
    val i18nKey: String? = null,
    val instance: String? = null,
    val locale: String? = null,
    val status: Int,
    val title: String,
    val traceId: String,
    val type: String
)
