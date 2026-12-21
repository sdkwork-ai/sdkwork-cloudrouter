package com.sdkwork.cloudrouter.open

data class OpenAiRechargeOrderCreateRequest(
    val amount: String? = null,
    val idempotencyKey: String? = null,
    val packageId: String? = null,
    val paymentMethod: String? = null
)
