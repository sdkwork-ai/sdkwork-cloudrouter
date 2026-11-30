package com.sdkwork.cloudrouter.backend

data class PaymentProviderInventoryItem(
    val capabilities: List<String>,
    val createdAt: String? = null,
    val displayName: String,
    val id: String,
    val providerCode: String,
    val providerType: String,
    val sortOrder: Int,
    val status: String,
    val supportedCountries: List<String>,
    val supportedCurrencies: List<String>,
    val updatedAt: String? = null
)
