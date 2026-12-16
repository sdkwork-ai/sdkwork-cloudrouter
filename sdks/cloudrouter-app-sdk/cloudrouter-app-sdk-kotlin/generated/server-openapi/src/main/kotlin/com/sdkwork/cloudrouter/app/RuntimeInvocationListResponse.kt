package com.sdkwork.cloudrouter.app

data class RuntimeInvocationListResponse(
    val items: List<RuntimeInvocationItem>,
    val pageInfo: PageInfo
)
