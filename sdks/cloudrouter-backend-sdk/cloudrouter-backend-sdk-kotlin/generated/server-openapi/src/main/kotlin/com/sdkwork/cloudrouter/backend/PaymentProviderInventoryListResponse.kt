package com.sdkwork.cloudrouter.backend

data class PaymentProviderInventoryListResponse(
    val items: List<PaymentProviderInventoryItem>,
    val pageInfo: PageInfo
)
