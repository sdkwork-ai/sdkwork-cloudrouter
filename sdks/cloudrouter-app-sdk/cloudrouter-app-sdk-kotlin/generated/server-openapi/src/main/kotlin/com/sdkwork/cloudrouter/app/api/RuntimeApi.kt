package com.sdkwork.cloudrouter.app.api

import com.fasterxml.jackson.core.type.TypeReference
import com.fasterxml.jackson.databind.ObjectMapper
import com.fasterxml.jackson.module.kotlin.registerKotlinModule
import com.sdkwork.cloudrouter.app.*
import com.sdkwork.cloudrouter.app.http.HttpClient

class RuntimeApi(private val client: HttpClient) {

    /** List runtime invocations */
    suspend fun invocationsList(cursor: String? = null, pageSize: Int? = null, conversationId: String? = null, chatTurnId: String? = null, agentSessionId: String? = null, runtime: String? = null, status: String? = null): InvocationsListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("cursor", cursor, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            QueryParameterSpec("conversation_id", conversationId, "form", true, false, null),
            QueryParameterSpec("chat_turn_id", chatTurnId, "form", true, false, null),
            QueryParameterSpec("agent_session_id", agentSessionId, "form", true, false, null),
            QueryParameterSpec("runtime", runtime, "form", true, false, null),
            QueryParameterSpec("status", status, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/runtime/invocations"), query))
        return client.convertValue(raw, object : TypeReference<InvocationsListResult>() {})
    }

    /** Create runtime invocation */
    suspend fun invocationsCreate(body: CreateRuntimeInvocationRequest): InvocationsCreateResult? {
        val raw = client.post(ApiPaths.appPath("/runtime/invocations"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<InvocationsCreateResult>() {})
    }

    /** Retrieve runtime invocation */
    suspend fun invocationsRetrieve(invocationId: String): InvocationsRetrieveResult? {
        val raw = client.get(ApiPaths.appPath("/runtime/invocations/${serializePathParameter(invocationId, PathParameterSpec("invocationId", "simple", false))}"))
        return client.convertValue(raw, object : TypeReference<InvocationsRetrieveResult>() {})
    }

    /** List runtime artifacts */
    suspend fun invocationsArtifactsList(invocationId: String, page: Int? = null, pageSize: Int? = null): InvocationsArtifactsListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/runtime/invocations/${serializePathParameter(invocationId, PathParameterSpec("invocationId", "simple", false))}/artifacts"), query))
        return client.convertValue(raw, object : TypeReference<InvocationsArtifactsListResult>() {})
    }

    /** Create runtime artifact */
    suspend fun invocationsArtifactsCreate(invocationId: String, body: CreateRuntimeArtifactRequest): InvocationsArtifactsCreateResult? {
        val raw = client.post(ApiPaths.appPath("/runtime/invocations/${serializePathParameter(invocationId, PathParameterSpec("invocationId", "simple", false))}/artifacts"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<InvocationsArtifactsCreateResult>() {})
    }

    /** Complete runtime invocation */
    suspend fun invocationsCompletionsCreate(invocationId: String, body: CompleteRuntimeInvocationRequest): InvocationsCompletionsCreateResult? {
        val raw = client.post(ApiPaths.appPath("/runtime/invocations/${serializePathParameter(invocationId, PathParameterSpec("invocationId", "simple", false))}/completions"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<InvocationsCompletionsCreateResult>() {})
    }

    /** List runtime events */
    suspend fun invocationsEventsList(invocationId: String, page: Int? = null, pageSize: Int? = null): InvocationsEventsListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/runtime/invocations/${serializePathParameter(invocationId, PathParameterSpec("invocationId", "simple", false))}/events"), query))
        return client.convertValue(raw, object : TypeReference<InvocationsEventsListResult>() {})
    }

    /** Create runtime event */
    suspend fun invocationsEventsCreate(invocationId: String, body: CreateRuntimeEventRequest): InvocationsEventsCreateResult? {
        val raw = client.post(ApiPaths.appPath("/runtime/invocations/${serializePathParameter(invocationId, PathParameterSpec("invocationId", "simple", false))}/events"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<InvocationsEventsCreateResult>() {})
    }

    /** Stream runtime events */
    suspend fun invocationsEventsStreamRetrieve(invocationId: String, afterEventNo: String? = null): InvocationsEventsStreamRetrieveResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("after_event_no", afterEventNo, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/runtime/invocations/${serializePathParameter(invocationId, PathParameterSpec("invocationId", "simple", false))}/events/stream"), query))
        return client.convertValue(raw, object : TypeReference<InvocationsEventsStreamRetrieveResult>() {})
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

    private data class QueryParameterSpec(
        val name: String,
        val value: Any?,
        val style: String,
        val explode: Boolean,
        val allowReserved: Boolean,
        val contentType: String?,
    )

    private val queryObjectMapper = ObjectMapper().registerKotlinModule()

    private fun buildQueryString(parameters: List<QueryParameterSpec>): String {
        val pairs = mutableListOf<String>()
        parameters.forEach { appendSerializedParameter(pairs, it) }
        return pairs.joinToString("&")
    }

    private fun appendSerializedParameter(pairs: MutableList<String>, parameter: QueryParameterSpec) {
        val value = parameter.value ?: return
        if (!parameter.contentType.isNullOrBlank()) {
            val json = queryObjectMapper.writeValueAsString(value)
            pairs += urlEncode(parameter.name) + "=" + encodeQueryValue(json, parameter.allowReserved)
            return
        }

        val style = parameter.style.ifBlank { "form" }
        when (value) {
            is Iterable<*> -> appendArrayParameter(pairs, parameter.name, value, style, parameter.explode, parameter.allowReserved)
            is Map<*, *> -> if (style == "deepObject") {
                appendDeepObjectParameter(pairs, parameter.name, value, parameter.allowReserved)
            } else {
                appendObjectParameter(pairs, parameter.name, value, style, parameter.explode, parameter.allowReserved)
            }
            else -> pairs += urlEncode(parameter.name) + "=" + encodeQueryValue(value.toString(), parameter.allowReserved)
        }
    }

    private fun appendArrayParameter(
        pairs: MutableList<String>,
        name: String,
        values: Iterable<*>,
        style: String,
        explode: Boolean,
        allowReserved: Boolean,
    ) {
        val serialized = values.mapNotNull { it?.toString() }
        if (serialized.isEmpty()) return
        if (style == "form" && explode) {
            serialized.forEach { pairs += urlEncode(name) + "=" + encodeQueryValue(it, allowReserved) }
            return
        }
        pairs += urlEncode(name) + "=" + encodeQueryValue(serialized.joinToString(","), allowReserved)
    }

    private fun appendObjectParameter(
        pairs: MutableList<String>,
        name: String,
        values: Map<*, *>,
        style: String,
        explode: Boolean,
        allowReserved: Boolean,
    ) {
        val serialized = mutableListOf<String>()
        values.forEach { (key, value) ->
            if (value == null) return@forEach
            if (style == "form" && explode) {
                pairs += urlEncode(key.toString()) + "=" + encodeQueryValue(value.toString(), allowReserved)
            } else {
                serialized += key.toString()
                serialized += value.toString()
            }
        }
        if (serialized.isNotEmpty()) {
            pairs += urlEncode(name) + "=" + encodeQueryValue(serialized.joinToString(","), allowReserved)
        }
    }

    private fun appendDeepObjectParameter(pairs: MutableList<String>, name: String, values: Map<*, *>, allowReserved: Boolean) {
        values.forEach { (key, value) ->
            if (value != null) {
                pairs += urlEncode("$name[$key]") + "=" + encodeQueryValue(value.toString(), allowReserved)
            }
        }
    }

    private fun encodeQueryValue(value: String, allowReserved: Boolean): String {
        var encoded = urlEncode(value)
        if (!allowReserved) return encoded
        mapOf(
            "%3A" to ":", "%2F" to "/", "%3F" to "?", "%23" to "#",
            "%5B" to "[", "%5D" to "]", "%40" to "@", "%21" to "!",
            "%24" to "$", "%26" to "&", "%27" to "'", "%28" to "(",
            "%29" to ")", "%2A" to "*", "%2B" to "+", "%2C" to ",",
            "%3B" to ";", "%3D" to "=",
        ).forEach { (escaped, reserved) -> encoded = encoded.replace(escaped, reserved) }
        return encoded
    }

    private fun urlEncode(value: String): String {
        return java.net.URLEncoder.encode(value, java.nio.charset.StandardCharsets.UTF_8)
    }

}
