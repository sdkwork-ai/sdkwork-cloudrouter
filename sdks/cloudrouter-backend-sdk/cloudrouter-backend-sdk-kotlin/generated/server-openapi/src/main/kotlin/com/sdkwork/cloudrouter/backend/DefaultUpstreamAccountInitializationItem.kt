package com.sdkwork.cloudrouter.backend

data class DefaultUpstreamAccountInitializationItem(
    val accountCode: String,
    val accountName: String,
    val groupCodes: List<String>,
    val status: String,
    val supplierCode: String,
    val supplierType: String,
    val vendorCode: String,
    val vendorName: String
)
