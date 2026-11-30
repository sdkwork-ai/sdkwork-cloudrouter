package com.sdkwork.cloudrouter.backend

data class CreateUpstreamSupplierRequest(
    val adapterCode: String,
    val defaultBaseUrl: String? = null,
    val defaultVendorCode: String? = null,
    val description: String? = null,
    val displayName: String? = null,
    val docsUrl: String? = null,
    val environment: Int? = null,
    val modelBlacklist: List<UpstreamSupplierModelListEntry>? = null,
    val modelWhitelist: List<UpstreamSupplierModelListEntry>? = null,
    val protocols: List<LlmProtocolConfig>,
    val regionCode: String? = null,
    val sortOrder: Int? = null,
    val status: Int? = null,
    val supplierCode: String? = null,
    val supplierName: String,
    val supplierType: String,
    val websiteUrl: String? = null
)
