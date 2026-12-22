package com.sdkwork.cloudrouter.open.api

import com.fasterxml.jackson.core.type.TypeReference
import com.fasterxml.jackson.databind.ObjectMapper
import com.fasterxml.jackson.module.kotlin.registerKotlinModule
import com.sdkwork.cloudrouter.open.*
import com.sdkwork.cloudrouter.open.http.HttpClient

class ImagesXaiApi(private val client: HttpClient) {

    /** xAI Grok Imagine image edit */
    suspend fun createV1ImagesEdit(body: XaiImageEditRequest): XaiImageGenerationResponse? {
        val raw = client.post("/xai/v1/images/edits", body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<XaiImageGenerationResponse>() {})
    }

    /** xAI Grok Imagine image generation */
    suspend fun createV1ImagesGeneration(body: XaiImageGenerationRequest): XaiImageGenerationResponse? {
        val raw = client.post("/xai/v1/images/generations", body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<XaiImageGenerationResponse>() {})
    }



}
