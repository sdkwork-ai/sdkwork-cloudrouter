package com.sdkwork.cloudrouter.backend.api

import com.fasterxml.jackson.core.type.TypeReference
import com.fasterxml.jackson.databind.ObjectMapper
import com.fasterxml.jackson.module.kotlin.registerKotlinModule
import com.sdkwork.cloudrouter.backend.*
import com.sdkwork.cloudrouter.backend.http.HttpClient

class MemoryApi(private val client: HttpClient) {

    /** List memory records */
    suspend fun memoriesList(): MemoriesListResult? {
        val raw = client.get(ApiPaths.backendPath("/memory/memories"))
        return client.convertValue(raw, object : TypeReference<MemoriesListResult>() {})
    }

    /** List memory categories */
    suspend fun spacesList(): SpacesListResult? {
        val raw = client.get(ApiPaths.backendPath("/memory/spaces"))
        return client.convertValue(raw, object : TypeReference<SpacesListResult>() {})
    }



}
