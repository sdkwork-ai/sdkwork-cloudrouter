package com.sdkwork.cloudrouter.app

data class GatewayTrace(
    val duration: String,
    val endpoint: String,
    val id: String,
    val ip: String,
    val method: String,
    val status: Int,
    val time: String,
    val upstreamAccount: String
)
