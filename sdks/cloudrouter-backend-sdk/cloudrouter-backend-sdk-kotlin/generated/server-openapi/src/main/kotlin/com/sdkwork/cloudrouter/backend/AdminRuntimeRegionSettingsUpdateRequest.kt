package com.sdkwork.cloudrouter.backend

data class AdminRuntimeRegionSettingsUpdateRequest(
    val currentRegionCode: String,
    val currentRegionName: String,
    val remark: String
)
