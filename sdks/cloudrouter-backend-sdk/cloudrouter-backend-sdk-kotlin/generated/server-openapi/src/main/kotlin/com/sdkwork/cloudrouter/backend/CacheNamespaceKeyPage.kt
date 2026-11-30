package com.sdkwork.cloudrouter.backend

data class CacheNamespaceKeyPage(
    val instanceName: String,
    val items: List<Map<String, String>>,
    val namespace: String,
    val pageInfo: PageInfo,
    val returnedItems: String,
    val scanComplete: Boolean,
    val scannedItems: String
)
