package com.sdkwork.cloudrouter.open.api

import com.fasterxml.jackson.core.type.TypeReference
import com.fasterxml.jackson.databind.ObjectMapper
import com.fasterxml.jackson.module.kotlin.registerKotlinModule
import com.sdkwork.cloudrouter.open.*
import com.sdkwork.cloudrouter.open.http.HttpClient

class SystemoneApi(private val client: HttpClient) {

    /** TypeSafe AI System One decision */
    suspend fun create(body: TypeSafeSystemOneRequest): TypeSafeSystemOneResponse? {
        val raw = client.post(ApiPaths.aiPath("/systemone"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<TypeSafeSystemOneResponse>() {})
    }



}
