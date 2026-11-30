package com.sdkwork.cloudrouter.backend.api

import com.fasterxml.jackson.core.type.TypeReference
import com.fasterxml.jackson.databind.ObjectMapper
import com.fasterxml.jackson.module.kotlin.registerKotlinModule
import com.sdkwork.cloudrouter.backend.*
import com.sdkwork.cloudrouter.backend.http.HttpClient

class McpApi(private val client: HttpClient) {

    /** List admin categories */
    suspend fun categoriesList(): CategoriesListResult? {
        val raw = client.get(ApiPaths.backendPath("/mcp/categories"))
        return client.convertValue(raw, object : TypeReference<CategoriesListResult>() {})
    }

    /** Upsert admin category */
    suspend fun categoriesCreate(): CategoriesCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/mcp/categories"), null)
        return client.convertValue(raw, object : TypeReference<CategoriesCreateResult>() {})
    }

    /** List admin invocations */
    suspend fun invocationsList(): InvocationsListResult? {
        val raw = client.get(ApiPaths.backendPath("/mcp/invocations"))
        return client.convertValue(raw, object : TypeReference<InvocationsListResult>() {})
    }

    /** Append admin invocation */
    suspend fun invocationsCreate(): InvocationsCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/mcp/invocations"), null)
        return client.convertValue(raw, object : TypeReference<InvocationsCreateResult>() {})
    }

    /** List admin servers */
    suspend fun serversList(): ServersListResult? {
        val raw = client.get(ApiPaths.backendPath("/mcp/servers"))
        return client.convertValue(raw, object : TypeReference<ServersListResult>() {})
    }

    /** Create admin server */
    suspend fun serversCreate(): ServersCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/mcp/servers"), null)
        return client.convertValue(raw, object : TypeReference<ServersCreateResult>() {})
    }

    /** List admin connectors */
    suspend fun serversConnectorsList(serverId: String): ServersConnectorsListResult? {
        val raw = client.get(ApiPaths.backendPath("/mcp/servers/${serializePathParameter(serverId, PathParameterSpec("serverId", "simple", false))}/connectors"))
        return client.convertValue(raw, object : TypeReference<ServersConnectorsListResult>() {})
    }

    /** Upsert admin connector */
    suspend fun serversConnectorsCreate(serverId: String): ServersConnectorsCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/mcp/servers/${serializePathParameter(serverId, PathParameterSpec("serverId", "simple", false))}/connectors"), null)
        return client.convertValue(raw, object : TypeReference<ServersConnectorsCreateResult>() {})
    }

    /** Delete admin connector */
    suspend fun serversConnectorsDelete(serverId: String, connectorKey: String): Unit {
        client.delete(ApiPaths.backendPath("/mcp/servers/${serializePathParameter(serverId, PathParameterSpec("serverId", "simple", false))}/connectors/${serializePathParameter(connectorKey, PathParameterSpec("connectorKey", "simple", false))}"))
    }

    /** Upsert admin prompt */
    suspend fun serversPromptsCreate(serverId: String): ServersPromptsCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/mcp/servers/${serializePathParameter(serverId, PathParameterSpec("serverId", "simple", false))}/prompts"), null)
        return client.convertValue(raw, object : TypeReference<ServersPromptsCreateResult>() {})
    }

    /** Upsert admin resource */
    suspend fun serversResourcesCreate(serverId: String): ServersResourcesCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/mcp/servers/${serializePathParameter(serverId, PathParameterSpec("serverId", "simple", false))}/resources"), null)
        return client.convertValue(raw, object : TypeReference<ServersResourcesCreateResult>() {})
    }

    /** Upsert admin tool */
    suspend fun serversToolsCreate(serverId: String): ServersToolsCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/mcp/servers/${serializePathParameter(serverId, PathParameterSpec("serverId", "simple", false))}/tools"), null)
        return client.convertValue(raw, object : TypeReference<ServersToolsCreateResult>() {})
    }

    /** Delete admin server */
    suspend fun serversDelete(serverKey: String): Unit {
        client.delete(ApiPaths.backendPath("/mcp/servers/${serializePathParameter(serverKey, PathParameterSpec("serverKey", "simple", false))}"))
    }

    /** Update admin server */
    suspend fun serversUpdate(serverKey: String): ServersUpdateResult? {
        val raw = client.put(ApiPaths.backendPath("/mcp/servers/${serializePathParameter(serverKey, PathParameterSpec("serverKey", "simple", false))}"), null)
        return client.convertValue(raw, object : TypeReference<ServersUpdateResult>() {})
    }

    private data class PathParameterSpec(val name: String, val style: String, val explode: Boolean)

    private fun serializePathParameter(value: Any?, spec: PathParameterSpec): String {
        if (value == null) return ""
        val style = spec.style.ifBlank { "simple" }
        return when (value) {
            is Iterable<*> -> serializePathArray(spec.name, value, style, spec.explode)
            is Map<*, *> -> serializePathObject(spec.name, value, style, spec.explode)
            else -> pathPrimitivePrefix(spec.name, style) + pathEncode(value.toString())
        }
    }

    private fun serializePathArray(name: String, values: Iterable<*>, style: String, explode: Boolean): String {
        val serialized = values.mapNotNull { it?.toString()?.let(::pathEncode) }
        if (serialized.isEmpty()) return pathPrefix(name, style)
        if (style == "matrix") {
            if (explode) {
                return serialized.joinToString("") { ";$name=$it" }
            }
            return ";$name=" + serialized.joinToString(",")
        }
        val separator = if (explode) "." else ","
        return pathPrefix(name, style) + serialized.joinToString(separator)
    }

    private fun serializePathObject(name: String, values: Map<*, *>, style: String, explode: Boolean): String {
        val entries = mutableListOf<String>()
        val exploded = mutableListOf<String>()
        values.forEach { (key, value) ->
            if (value == null) return@forEach
            val escapedKey = pathEncode(key.toString())
            val escapedValue = pathEncode(value.toString())
            if (explode) {
                if (style == "matrix") {
                    exploded += ";$escapedKey=$escapedValue"
                } else {
                    exploded += "$escapedKey=$escapedValue"
                }
            } else {
                entries += escapedKey
                entries += escapedValue
            }
        }
        if (style == "matrix") {
            if (explode) return exploded.joinToString("")
            return ";$name=" + entries.joinToString(",")
        }
        if (explode) {
            val separator = if (style == "label") "." else ","
            return pathPrefix(name, style) + exploded.joinToString(separator)
        }
        return pathPrefix(name, style) + entries.joinToString(",")
    }

    private fun pathPrefix(name: String, style: String): String {
        return when (style) {
            "label" -> "."
            "matrix" -> ";$name"
            else -> ""
        }
    }

    private fun pathPrimitivePrefix(name: String, style: String): String {
        return if (style == "matrix") ";$name=" else pathPrefix(name, style)
    }

    private fun pathEncode(value: String): String {
        return java.net.URLEncoder.encode(value, java.nio.charset.StandardCharsets.UTF_8).replace("+", "%20")
    }


}
