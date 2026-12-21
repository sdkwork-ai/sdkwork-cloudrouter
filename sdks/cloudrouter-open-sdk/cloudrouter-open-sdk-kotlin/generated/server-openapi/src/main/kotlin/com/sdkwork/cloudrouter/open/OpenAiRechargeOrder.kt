package com.sdkwork.cloudrouter.open

data class OpenAiRechargeOrder(
    val amount: String,
    val cashierUrl: String,
    val createdAt: String,
    val currencyCode: String,
    val expiresAt: String,
    val nextAction: String,
    val orderId: String,
    val orderNo: String,
    val outTradeNo: String,
    val paidAt: String,
    val points: Int,
    val qrCodePayload: String,
    val status: String
)
