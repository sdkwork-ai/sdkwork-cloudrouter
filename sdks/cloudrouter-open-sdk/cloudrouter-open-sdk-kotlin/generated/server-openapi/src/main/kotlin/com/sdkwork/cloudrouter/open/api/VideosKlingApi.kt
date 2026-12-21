package com.sdkwork.cloudrouter.open.api

import com.fasterxml.jackson.core.type.TypeReference
import com.fasterxml.jackson.databind.ObjectMapper
import com.fasterxml.jackson.module.kotlin.registerKotlinModule
import com.sdkwork.cloudrouter.open.*
import com.sdkwork.cloudrouter.open.http.HttpClient

class VideosKlingApi(private val client: HttpClient) {

    /** Kling create avatar video */
    suspend fun createV1VideosAvatar(body: KlingAvatarCreateRequest): KlingVideoGenerationTask? {
        val raw = client.post("/kling/v1/videos/avatar", body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<KlingVideoGenerationTask>() {})
    }

    /** Kling video generation */
    suspend fun createV1VideosGeneration(body: KlingVideoGenerationRequest): KlingVideoGenerationTask? {
        val raw = client.post("/kling/v1/videos/generations", body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<KlingVideoGenerationTask>() {})
    }

    /** Kling retrieve video generation */
    suspend fun listV1VideosGenerations(taskId: String): KlingVideoGenerationTask? {
        val raw = client.get("/kling/v1/videos/generations/${serializePathParameter(taskId, PathParameterSpec("task_id", "simple", false))}")
        return client.convertValue(raw, object : TypeReference<KlingVideoGenerationTask>() {})
    }

    /** Kling image to video */
    suspend fun createV1VideosImage2video(body: KlingImageToVideoRequest): KlingVideoGenerationTask? {
        val raw = client.post("/kling/v1/videos/image2video", body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<KlingVideoGenerationTask>() {})
    }

    /** Kling retrieve image-to-video generation */
    suspend fun listV1VideosImage2video(taskId: String): KlingVideoGenerationTask? {
        val raw = client.get("/kling/v1/videos/image2video/${serializePathParameter(taskId, PathParameterSpec("task_id", "simple", false))}")
        return client.convertValue(raw, object : TypeReference<KlingVideoGenerationTask>() {})
    }

    /** Kling create motion control video */
    suspend fun createV1VideosMotionControl(body: KlingMotionControlRequest): KlingVideoGenerationTask? {
        val raw = client.post("/kling/v1/videos/motion-control", body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<KlingVideoGenerationTask>() {})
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
