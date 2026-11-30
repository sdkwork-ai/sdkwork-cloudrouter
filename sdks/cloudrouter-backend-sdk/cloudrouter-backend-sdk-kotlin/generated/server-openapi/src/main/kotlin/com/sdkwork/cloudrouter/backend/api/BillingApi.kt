package com.sdkwork.cloudrouter.backend.api

import com.fasterxml.jackson.core.type.TypeReference
import com.fasterxml.jackson.databind.ObjectMapper
import com.fasterxml.jackson.module.kotlin.registerKotlinModule
import com.sdkwork.cloudrouter.backend.*
import com.sdkwork.cloudrouter.backend.http.HttpClient

class BillingApi(private val client: HttpClient) {

    /** List */
    suspend fun exchangeRulesList(sourceAssetType: String? = null, targetAssetType: String? = null, status: String? = null, page: Int? = null, pageSize: Int? = null): ExchangeRulesListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("source_asset_type", sourceAssetType, "form", true, false, null),
            QueryParameterSpec("target_asset_type", targetAssetType, "form", true, false, null),
            QueryParameterSpec("status", status, "form", true, false, null),
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/billing/exchange_rules"), query))
        return client.convertValue(raw, object : TypeReference<ExchangeRulesListResult>() {})
    }

    /** Update */
    suspend fun exchangeRulesUpdate(body: ExchangeRuleMutationRequest): ExchangeRulesUpdateResult? {
        val raw = client.put(ApiPaths.backendPath("/billing/exchange_rules"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<ExchangeRulesUpdateResult>() {})
    }

    /** List recharge records */
    suspend fun rechargeRecordsList(page: Int? = null, pageSize: Int? = null): RechargeRecordsListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/billing/recharges/records"), query))
        return client.convertValue(raw, object : TypeReference<RechargeRecordsListResult>() {})
    }

    /** List recharge record */
    suspend fun rechargeRecordsRetrieve(orderNo: String): RechargeRecordsRetrieveResult? {
        val raw = client.get(ApiPaths.backendPath("/billing/recharges/records/${serializePathParameter(orderNo, PathParameterSpec("orderNo", "simple", false))}"))
        return client.convertValue(raw, object : TypeReference<RechargeRecordsRetrieveResult>() {})
    }

    /** List referral strategies */
    suspend fun referralStrategiesList(page: Int? = null, pageSize: Int? = null, status: String? = null, q: String? = null): ReferralStrategiesListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            QueryParameterSpec("status", status, "form", true, false, null),
            QueryParameterSpec("q", q, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/billing/referral_strategies"), query))
        return client.convertValue(raw, object : TypeReference<ReferralStrategiesListResult>() {})
    }

    /** Create referral strategy */
    suspend fun referralStrategiesCreate(body: AdminReferralStrategyMutationRequest): ReferralStrategiesCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/billing/referral_strategies"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<ReferralStrategiesCreateResult>() {})
    }

    /** Delete referral strategy */
    suspend fun referralStrategiesDelete(strategyId: String): Unit {
        client.delete(ApiPaths.backendPath("/billing/referral_strategies/${serializePathParameter(strategyId, PathParameterSpec("strategyId", "simple", false))}"))
    }

    /** Retrieve referral strategy */
    suspend fun referralStrategiesRetrieve(strategyId: String): ReferralStrategiesRetrieveResult? {
        val raw = client.get(ApiPaths.backendPath("/billing/referral_strategies/${serializePathParameter(strategyId, PathParameterSpec("strategyId", "simple", false))}"))
        return client.convertValue(raw, object : TypeReference<ReferralStrategiesRetrieveResult>() {})
    }

    /** Update referral strategy */
    suspend fun referralStrategiesUpdate(strategyId: String, body: AdminReferralStrategyMutationRequest): ReferralStrategiesUpdateResult? {
        val raw = client.patch(ApiPaths.backendPath("/billing/referral_strategies/${serializePathParameter(strategyId, PathParameterSpec("strategyId", "simple", false))}"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<ReferralStrategiesUpdateResult>() {})
    }

    /** List referral relations */
    suspend fun referralRelationsList(page: Int? = null, pageSize: Int? = null, q: String? = null): ReferralRelationsListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            QueryParameterSpec("q", q, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/billing/referrals/relations"), query))
        return client.convertValue(raw, object : TypeReference<ReferralRelationsListResult>() {})
    }

    /** List referral stats */
    suspend fun referralStatsList(page: Int? = null, pageSize: Int? = null): ReferralStatsListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/billing/referrals/stats"), query))
        return client.convertValue(raw, object : TypeReference<ReferralStatsListResult>() {})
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
