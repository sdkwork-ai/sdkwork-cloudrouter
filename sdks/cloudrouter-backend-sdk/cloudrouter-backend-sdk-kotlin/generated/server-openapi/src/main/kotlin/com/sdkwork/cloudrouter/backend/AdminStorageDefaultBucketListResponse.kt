package com.sdkwork.cloudrouter.backend

data class AdminStorageDefaultBucketListResponse(
    val items: List<AdminStorageDefaultBucket>,
    val pageInfo: PageInfo
)
