package com.sdkwork.cloudrouter.open.api

import com.fasterxml.jackson.core.type.TypeReference
import com.fasterxml.jackson.databind.ObjectMapper
import com.fasterxml.jackson.module.kotlin.registerKotlinModule
import com.sdkwork.cloudrouter.open.*
import com.sdkwork.cloudrouter.open.http.HttpClient

class T2aV2Api(private val client: HttpClient) {

    /** MiniMax speech synthesis */
    suspend fun createT2aV(body: MinimaxTextToSpeechRequest): MinimaxTextToSpeechResponse? {
        val raw = client.post(ApiPaths.aiPath("/t2a_v2"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<MinimaxTextToSpeechResponse>() {})
    }



}
