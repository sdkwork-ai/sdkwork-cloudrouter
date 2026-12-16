package com.sdkwork.cloudrouter.app

data class AppRoutingRequestTrace(
    val duration: String,
    val endedAt: String,
    val errorMessageMasked: String,
    val errorType: String,
    val httpMethod: String,
    val id: String,
    val model: String,
    val providerErrorCode: String,
    val requestBytes: String,
    val requestPath: String,
    val requestPayloadHash: String,
    val responseBytes: String,
    val responsePayloadHash: String,
    val startedAt: String,
    val status: String,
    val streaming: Boolean,
    val time: String,
    val tokens: String,
    val traceId: String,
    val upstreamAccountCode: String,
    val upstreamAccountGroupCode: String,
    val upstreamAccountGroupId: String,
    val upstreamAccountGroupName: String,
    val upstreamAccountId: String,
    val upstreamAccountName: String
)
