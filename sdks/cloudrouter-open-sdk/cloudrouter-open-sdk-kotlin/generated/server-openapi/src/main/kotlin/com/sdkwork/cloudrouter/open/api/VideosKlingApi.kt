package com.sdkwork.cloudrouter.open.api

import com.fasterxml.jackson.core.type.TypeReference
import com.fasterxml.jackson.databind.ObjectMapper
import com.fasterxml.jackson.module.kotlin.registerKotlinModule
import com.sdkwork.cloudrouter.open.*
import com.sdkwork.cloudrouter.open.http.HttpClient

class VideosKlingApi(private val client: HttpClient) {

    /** Kling create motion control video */
    suspend fun createKling(body: KlingMotionControlRequest): KlingVideoGenerationTask? {
        val raw = client.post("/motion-control/kling-2.6", body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<KlingVideoGenerationTask>() {})
    }



}
