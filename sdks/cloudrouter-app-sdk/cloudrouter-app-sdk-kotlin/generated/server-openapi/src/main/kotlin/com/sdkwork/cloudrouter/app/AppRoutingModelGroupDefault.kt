package com.sdkwork.cloudrouter.app

data class AppRoutingModelGroupDefault(
    val accountGroupCode: String,
    val accountGroupId: String,
    val accountGroupName: String,
    val modality: String,
    val model: String,
    val priority: Int,
    val scope: String,
    val vendorCode: String
)
