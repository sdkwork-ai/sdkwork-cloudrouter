package com.sdkwork.cloudrouter.backend

data class UpstreamAccountCredentialListResponse(
    val items: List<UpstreamAccountCredential>,
    val pageInfo: PageInfo
)
