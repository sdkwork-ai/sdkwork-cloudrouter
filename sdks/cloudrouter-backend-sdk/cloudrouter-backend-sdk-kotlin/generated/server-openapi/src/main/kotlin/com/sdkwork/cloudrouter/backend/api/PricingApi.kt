package com.sdkwork.cloudrouter.backend.api

import com.fasterxml.jackson.core.type.TypeReference
import com.fasterxml.jackson.databind.ObjectMapper
import com.fasterxml.jackson.module.kotlin.registerKotlinModule
import com.sdkwork.cloudrouter.backend.*
import com.sdkwork.cloudrouter.backend.http.HttpClient

class PricingApi(private val client: HttpClient) {

    /** List pricing default regions */
    suspend fun defaultRegionsList(q: String? = null, page: Int? = null, pageSize: Int? = null): DefaultRegionsListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("q", q, "form", true, false, null),
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/pricing/default_regions"), query))
        return client.convertValue(raw, object : TypeReference<DefaultRegionsListResult>() {})
    }

    /** Create pricing default region */
    suspend fun defaultRegionsCreate(body: PricingDefaultRegionCreateRequest): DefaultRegionsCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/pricing/default_regions"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<DefaultRegionsCreateResult>() {})
    }

    /** Delete pricing default region */
    suspend fun defaultRegionsDelete(defaultRegionId: String): Unit {
        client.delete(ApiPaths.backendPath("/pricing/default_regions/${serializePathParameter(defaultRegionId, PathParameterSpec("defaultRegionId", "simple", false))}"))
    }

    /** Update pricing default region */
    suspend fun defaultRegionsUpdate(defaultRegionId: String, body: PricingDefaultRegionCreateRequest): DefaultRegionsUpdateResult? {
        val raw = client.patch(ApiPaths.backendPath("/pricing/default_regions/${serializePathParameter(defaultRegionId, PathParameterSpec("defaultRegionId", "simple", false))}"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<DefaultRegionsUpdateResult>() {})
    }

    /** List admin official pricing products */
    suspend fun officialProductsList(category: String? = null, q: String? = null, vendorCodes: List<String>? = null, regionCode: String? = null, page: Int? = null, pageSize: Int? = null): OfficialProductsListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("category", category, "form", true, false, null),
            QueryParameterSpec("q", q, "form", true, false, null),
            QueryParameterSpec("vendor_codes", vendorCodes, "form", false, false, null),
            QueryParameterSpec("region_code", regionCode, "form", true, false, null),
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/pricing/official_products"), query))
        return client.convertValue(raw, object : TypeReference<OfficialProductsListResult>() {})
    }

    /** List admin official pricing rates */
    suspend fun officialRatesList(category: String? = null, q: String? = null, vendorCode: String? = null, regionCode: String? = null, meterCode: String? = null, currencyCode: String? = null, page: Int? = null, pageSize: Int? = null): OfficialRatesListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("category", category, "form", true, false, null),
            QueryParameterSpec("q", q, "form", true, false, null),
            QueryParameterSpec("vendor_code", vendorCode, "form", true, false, null),
            QueryParameterSpec("region_code", regionCode, "form", true, false, null),
            QueryParameterSpec("meter_code", meterCode, "form", true, false, null),
            QueryParameterSpec("currency_code", currencyCode, "form", true, false, null),
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/pricing/official_rates"), query))
        return client.convertValue(raw, object : TypeReference<OfficialRatesListResult>() {})
    }

    /** Refresh admin official pricing rates */
    suspend fun officialRatesRefresh(): OfficialRatesRefreshResult? {
        val raw = client.post(ApiPaths.backendPath("/pricing/official_refresh"), null)
        return client.convertValue(raw, object : TypeReference<OfficialRatesRefreshResult>() {})
    }

    /** List pricing plans */
    suspend fun plansList(q: String? = null, basePriceSide: String? = null, status: String? = null, page: Int? = null, pageSize: Int? = null): PlansListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("q", q, "form", true, false, null),
            QueryParameterSpec("base_price_side", basePriceSide, "form", true, false, null),
            QueryParameterSpec("status", status, "form", true, false, null),
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/pricing/plans"), query))
        return client.convertValue(raw, object : TypeReference<PlansListResult>() {})
    }

    /** Create pricing plan */
    suspend fun plansCreate(body: PricingPlanCreateRequest): PlansCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/pricing/plans"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<PlansCreateResult>() {})
    }

    /** List pricing plan */
    suspend fun plansRetrieve(planId: String): PlansRetrieveResult? {
        val raw = client.get(ApiPaths.backendPath("/pricing/plans/${serializePathParameter(planId, PathParameterSpec("planId", "simple", false))}"))
        return client.convertValue(raw, object : TypeReference<PlansRetrieveResult>() {})
    }

    /** Update pricing plan */
    suspend fun plansUpdate(planId: String, body: PricingPlanUpdateRequest): PlansUpdateResult? {
        val raw = client.patch(ApiPaths.backendPath("/pricing/plans/${serializePathParameter(planId, PathParameterSpec("planId", "simple", false))}"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<PlansUpdateResult>() {})
    }

    /** Resolve price setting */
    suspend fun priceSettingsRetrieve(officialRateCode: String, regionCode: String? = null, pricingPlanId: String? = null, occurredAt: String? = null): PriceSettingsRetrieveResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("official_rate_code", officialRateCode, "form", true, false, null),
            QueryParameterSpec("region_code", regionCode, "form", true, false, null),
            QueryParameterSpec("pricing_plan_id", pricingPlanId, "form", true, false, null),
            QueryParameterSpec("occurred_at", occurredAt, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/pricing/price_settings/resolve"), query))
        return client.convertValue(raw, object : TypeReference<PriceSettingsRetrieveResult>() {})
    }

    /** Upsert price setting */
    suspend fun priceSettingsUpsert(body: PriceSettingUpsertRequest): PriceSettingsUpsertResult? {
        val raw = client.post(ApiPaths.backendPath("/pricing/price_settings/upsert"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<PriceSettingsUpsertResult>() {})
    }

    /** List pricing rate cards */
    suspend fun rateCardsList(subjectType: String? = null, pricingPlanId: String? = null, status: String? = null, page: Int? = null, pageSize: Int? = null): RateCardsListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("subject_type", subjectType, "form", true, false, null),
            QueryParameterSpec("pricing_plan_id", pricingPlanId, "form", true, false, null),
            QueryParameterSpec("status", status, "form", true, false, null),
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/pricing/rate_cards"), query))
        return client.convertValue(raw, object : TypeReference<RateCardsListResult>() {})
    }

    /** Create pricing rate card */
    suspend fun rateCardsCreate(body: RateCardCreateRequest): RateCardsCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/pricing/rate_cards"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<RateCardsCreateResult>() {})
    }

    /** Delete pricing rate card */
    suspend fun rateCardsDelete(rateCardId: String): Unit {
        client.delete(ApiPaths.backendPath("/pricing/rate_cards/${serializePathParameter(rateCardId, PathParameterSpec("rateCardId", "simple", false))}"))
    }

    /** Update pricing rate card */
    suspend fun rateCardsUpdate(rateCardId: String, body: RateCardUpdateRequest): RateCardsUpdateResult? {
        val raw = client.patch(ApiPaths.backendPath("/pricing/rate_cards/${serializePathParameter(rateCardId, PathParameterSpec("rateCardId", "simple", false))}"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<RateCardsUpdateResult>() {})
    }

    /** List pricing rules */
    suspend fun rulesList(q: String? = null, pricingPlanId: String? = null, status: String? = null, page: Int? = null, pageSize: Int? = null): RulesListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("q", q, "form", true, false, null),
            QueryParameterSpec("pricing_plan_id", pricingPlanId, "form", true, false, null),
            QueryParameterSpec("status", status, "form", true, false, null),
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/pricing/rules"), query))
        return client.convertValue(raw, object : TypeReference<RulesListResult>() {})
    }

    /** Create pricing rule */
    suspend fun rulesCreate(body: PricingRuleCreateRequest): RulesCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/pricing/rules"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<RulesCreateResult>() {})
    }

    /** Delete pricing rule */
    suspend fun rulesDelete(ruleId: String): Unit {
        client.delete(ApiPaths.backendPath("/pricing/rules/${serializePathParameter(ruleId, PathParameterSpec("ruleId", "simple", false))}"))
    }

    /** Update pricing rule */
    suspend fun rulesUpdate(ruleId: String, body: PricingRuleUpdateRequest): RulesUpdateResult? {
        val raw = client.patch(ApiPaths.backendPath("/pricing/rules/${serializePathParameter(ruleId, PathParameterSpec("ruleId", "simple", false))}"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<RulesUpdateResult>() {})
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
