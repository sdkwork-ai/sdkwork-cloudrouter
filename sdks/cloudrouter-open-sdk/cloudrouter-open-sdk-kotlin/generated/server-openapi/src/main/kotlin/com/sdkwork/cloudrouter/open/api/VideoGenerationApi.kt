package com.sdkwork.cloudrouter.open.api

import com.fasterxml.jackson.core.type.TypeReference
import com.fasterxml.jackson.databind.ObjectMapper
import com.fasterxml.jackson.module.kotlin.registerKotlinModule
import com.sdkwork.cloudrouter.open.*
import com.sdkwork.cloudrouter.open.http.HttpClient

class VideoGenerationApi(private val client: HttpClient) {

    /** MiniMax video generation */
    suspend fun createVideoGeneration(body: MinimaxVideoGenerationRequest): MinimaxVideoGenerationTask? {
        val raw = client.post(ApiPaths.aiPath("/video_generation"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<MinimaxVideoGenerationTask>() {})
    }



}
