package com.sdkwork.cloudrouter.open.api

import com.fasterxml.jackson.core.type.TypeReference
import com.fasterxml.jackson.databind.ObjectMapper
import com.fasterxml.jackson.module.kotlin.registerKotlinModule
import com.sdkwork.cloudrouter.open.*
import com.sdkwork.cloudrouter.open.http.HttpClient

class AudioVolcengineApi(private val client: HttpClient) {

    /** Volcengine create speech */
    suspend fun createSpeech(body: OpenAiSpeechCreateRequest): String? {
        val raw = client.post("/api/v3/audio/speech", body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<String>() {})
    }



}
