package com.sdkwork.cloudrouter.backend

data class AdminOfficialRateAnchor(
    val catalogKey: String,
    val currencyCode: String,
    val effectiveFrom: String? = null,
    val effectiveTo: String? = null,
    val meterCode: String,
    val meterDisplayName: String,
    val operationCode: String,
    val productCode: String,
    val providerCode: String,
    val rateCode: String,
    val regionCode: String,
    val resourceCode: String,
    val resourceType: String,
    val unitCode: String,
    val unitPrice: String,
    val unitSize: String,
    val vendorCode: String
)
