package com.sdkwork.cloudrouter.backend

data class CreateUpstreamSupplierRechargeOrderRequest(
    val amount: String? = null,
    val packageId: String? = null,
    val paymentMethod: String? = null
)
