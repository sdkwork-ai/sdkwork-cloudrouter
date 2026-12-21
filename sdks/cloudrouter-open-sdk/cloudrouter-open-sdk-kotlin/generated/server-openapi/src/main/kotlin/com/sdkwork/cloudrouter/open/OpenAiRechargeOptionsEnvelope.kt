package com.sdkwork.cloudrouter.open

data class OpenAiRechargeOptionsEnvelope(
    val code: Int,
    val data_: OpenAiRechargeOptions,
    val traceId: String
)
