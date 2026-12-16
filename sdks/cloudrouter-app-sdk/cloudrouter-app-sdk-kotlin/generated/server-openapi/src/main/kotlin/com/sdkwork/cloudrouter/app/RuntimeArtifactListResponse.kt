package com.sdkwork.cloudrouter.app

data class RuntimeArtifactListResponse(
    val items: List<RuntimeArtifactItem>,
    val pageInfo: PageInfo
)
