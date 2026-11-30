package com.sdkwork.cloudrouter.backend

data class RechargePackageMutationRequest(
    val bonusPoints: String,
    val currencyCode: String,
    val discount: Int,
    val priceAmount: String,
    val status: String
)
