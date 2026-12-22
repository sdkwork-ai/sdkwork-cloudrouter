package com.sdkwork.cloudrouter.open.api

import com.fasterxml.jackson.core.type.TypeReference
import com.fasterxml.jackson.databind.ObjectMapper
import com.fasterxml.jackson.module.kotlin.registerKotlinModule
import com.sdkwork.cloudrouter.open.*
import com.sdkwork.cloudrouter.open.http.HttpClient

class VoiceApi(private val client: HttpClient) {

    /** Create an instant voice clone */
    suspend fun createAdd(body: ElevenLabsVoiceAddRequest): ElevenLabsVoiceAddResponse? {
        val raw = client.post(ApiPaths.aiPath("/voices/add"), body, null, null, "multipart/form-data")
        return client.convertValue(raw, object : TypeReference<ElevenLabsVoiceAddResponse>() {})
    }



}
