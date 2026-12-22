package com.sdkwork.cloudrouter.open.api

import com.fasterxml.jackson.core.type.TypeReference
import com.fasterxml.jackson.databind.ObjectMapper
import com.fasterxml.jackson.module.kotlin.registerKotlinModule
import com.sdkwork.cloudrouter.open.*
import com.sdkwork.cloudrouter.open.http.HttpClient

class MusicGenerationApi(private val client: HttpClient) {

    /** Minimax create music generation */
    suspend fun createMusicGeneration(body: MiniMaxMusicGenerationRequest): MiniMaxMusicGenerationResponse? {
        val raw = client.post(ApiPaths.aiPath("/music_generation"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<MiniMaxMusicGenerationResponse>() {})
    }



}
