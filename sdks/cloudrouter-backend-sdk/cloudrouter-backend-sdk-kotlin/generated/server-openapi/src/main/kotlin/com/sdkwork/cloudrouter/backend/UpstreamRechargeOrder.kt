package com.sdkwork.cloudrouter.backend

data class UpstreamRechargeOrder(
    val amount: String,
    val cashierUrl: String,
    val createdAt: String,
    val currencyCode: String,
    val expiresAt: String,
    val id: String,
    val nextAction: String,
    val orderId: String,
    val orderNo: String,
    val outTradeNo: String,
    val paidAt: String,
    val points: Int,
    val qrCodePayload: String,
    val status: String
)
