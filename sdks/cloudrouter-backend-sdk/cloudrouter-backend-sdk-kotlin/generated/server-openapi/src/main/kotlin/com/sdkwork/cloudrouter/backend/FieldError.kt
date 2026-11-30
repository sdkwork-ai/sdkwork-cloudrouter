package com.sdkwork.cloudrouter.backend

data class FieldError(
    val code: Int? = null,
    val field_: String,
    val i18nKey: String? = null,
    val message: String,
    val params: Map<String, String>? = null
)
