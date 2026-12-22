package com.sdkwork.cloudrouter.open.api

import com.fasterxml.jackson.core.type.TypeReference
import com.fasterxml.jackson.databind.ObjectMapper
import com.fasterxml.jackson.module.kotlin.registerKotlinModule
import com.sdkwork.cloudrouter.open.*
import com.sdkwork.cloudrouter.open.http.HttpClient

class ImagesKlingApi(private val client: HttpClient) {

    /** Kling image generation */
    suspend fun createV1ImagesGeneration(body: KlingImageGenerationRequest): KlingImageGenerationTask? {
        val raw = client.post("/kling/v1/images/generations", body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<KlingImageGenerationTask>() {})
    }



}
