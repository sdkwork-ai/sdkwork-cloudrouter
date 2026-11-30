package com.sdkwork.cloudrouter.backend

data class UpdateUpstreamSupplierRequest(
    val adapterCode: String? = null,
    val defaultBaseUrl: String? = null,
    val defaultVendorCode: String? = null,
    val description: String? = null,
    val displayName: String? = null,
    val docsUrl: String? = null,
    val environment: Int? = null,
    val modelBlacklist: List<UpstreamSupplierModelListEntry>? = null,
    val modelWhitelist: List<UpstreamSupplierModelListEntry>? = null,
    val protocols: List<LlmProtocolConfig>? = null,
    val regionCode: String? = null,
    val sortOrder: Int? = null,
    val status: Int? = null,
    val supplierName: String? = null,
    val supplierType: String? = null,
    val websiteUrl: String? = null
)
