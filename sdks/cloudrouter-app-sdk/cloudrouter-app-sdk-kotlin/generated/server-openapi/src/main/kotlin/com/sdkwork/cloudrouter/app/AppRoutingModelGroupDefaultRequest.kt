package com.sdkwork.cloudrouter.app

data class AppRoutingModelGroupDefaultRequest(
    val accountGroup: String? = null,
    val accountGroups: List<String>? = null,
    val modality: String? = null,
    val model: String? = null,
    val scope: String,
    val vendorCode: String? = null
)
