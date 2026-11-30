package com.sdkwork.cloudrouter.backend

data class UpdatePaymentProviderRequest(
    val displayName: String? = null,
    val displayNameI18n: Map<String, String>? = null,
    val reason: String,
    val sortOrder: String? = null,
    val status: String? = null
)
