package com.sdkwork.cloudrouter.backend

data class AdminDefaultRegionItem(
    val catalogKey: String,
    val createdAt: String? = null,
    val currencyCode: String,
    val defaultRegionCode: String,
    val description: String? = null,
    val effectiveFrom: String? = null,
    val effectiveTo: String? = null,
    val id: String,
    val productCode: String,
    val providerCode: String? = null,
    val resourceCode: String? = null,
    val status: String,
    val updatedAt: String? = null,
    val vendorCode: String,
    val version: String
)
