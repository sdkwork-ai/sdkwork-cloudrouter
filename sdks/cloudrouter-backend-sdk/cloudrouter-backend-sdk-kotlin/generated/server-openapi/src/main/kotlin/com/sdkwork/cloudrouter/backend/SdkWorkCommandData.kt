package com.sdkwork.cloudrouter.backend

data class SdkWorkCommandData(
    val accepted: Boolean,
    val resourceId: String? = null,
    val status: String? = null
)
