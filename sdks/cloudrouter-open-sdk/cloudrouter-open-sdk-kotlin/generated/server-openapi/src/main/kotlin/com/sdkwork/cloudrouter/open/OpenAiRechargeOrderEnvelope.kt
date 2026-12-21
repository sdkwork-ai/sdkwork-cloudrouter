package com.sdkwork.cloudrouter.open

data class OpenAiRechargeOrderEnvelope(
    val code: Int,
    val data_: OpenAiRechargeOrder,
    val traceId: String
)
