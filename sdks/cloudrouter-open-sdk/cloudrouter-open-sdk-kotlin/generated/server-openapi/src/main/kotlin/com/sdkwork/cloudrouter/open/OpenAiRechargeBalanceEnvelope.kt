package com.sdkwork.cloudrouter.open

data class OpenAiRechargeBalanceEnvelope(
    val code: Int,
    val data_: OpenAiRechargeBalance,
    val traceId: String
)
