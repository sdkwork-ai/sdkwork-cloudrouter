package com.sdkwork.cloudrouter.backend

data class SdkWorkCommandResponse(
    val code: Int,
    val data_: Any,
    val traceId: String
)
