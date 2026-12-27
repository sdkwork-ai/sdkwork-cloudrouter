package com.sdkwork.cloudrouter.app.api

import com.fasterxml.jackson.core.type.TypeReference
import com.fasterxml.jackson.databind.ObjectMapper
import com.fasterxml.jackson.module.kotlin.registerKotlinModule
import com.sdkwork.cloudrouter.app.*
import com.sdkwork.cloudrouter.app.http.HttpClient

class AiApi(private val client: HttpClient) {

    /** List dashboard overview */
    suspend fun dashboardOverviewRetrieve(timeRange: String? = null, startTime: String? = null, endTime: String? = null): DashboardOverviewRetrieveResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("time_range", timeRange, "form", true, false, null),
            QueryParameterSpec("start_time", startTime, "form", true, false, null),
            QueryParameterSpec("end_time", endTime, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/dashboard/overview"), query))
        return client.convertValue(raw, object : TypeReference<DashboardOverviewRetrieveResult>() {})
    }

    /** List traces */
    suspend fun gatewayTracesList(cursor: String? = null, pageSize: Int? = null, q: String? = null): GatewayTracesListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("cursor", cursor, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            QueryParameterSpec("q", q, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/gateway/traces"), query))
        return client.convertValue(raw, object : TypeReference<GatewayTracesListResult>() {})
    }

    /** List official pricing rates */
    suspend fun pricingRatesList(category: String? = null, q: String? = null, vendorCode: String? = null, regionCode: String? = null, meterCode: String? = null, currencyCode: String? = null, page: Int? = null, pageSize: Int? = null): PricingRatesListResult? {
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
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/pricing/rates"), query))
        return client.convertValue(raw, object : TypeReference<PricingRatesListResult>() {})
    }

    /** List routing account groups */
    suspend fun routingAccountGroupsList(page: Int? = null, pageSize: Int? = null, q: String? = null): RoutingAccountGroupsListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            QueryParameterSpec("q", q, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/routing/account_groups"), query))
        return client.convertValue(raw, object : TypeReference<RoutingAccountGroupsListResult>() {})
    }

    /** List routing API keys */
    suspend fun routingApiKeysList(page: Int? = null, pageSize: Int? = null, q: String? = null): RoutingApiKeysListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            QueryParameterSpec("q", q, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/routing/api_keys"), query))
        return client.convertValue(raw, object : TypeReference<RoutingApiKeysListResult>() {})
    }

    /** List model group catalog */
    suspend fun routingModelGroupCatalogRetrieve(modality: String? = null, vendorCode: String? = null): RoutingModelGroupCatalogRetrieveResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("modality", modality, "form", true, false, null),
            QueryParameterSpec("vendor_code", vendorCode, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/routing/model_group_catalog"), query))
        return client.convertValue(raw, object : TypeReference<RoutingModelGroupCatalogRetrieveResult>() {})
    }

    /** List model group defaults */
    suspend fun routingModelGroupDefaultsRetrieve(): RoutingModelGroupDefaultsRetrieveResult? {
        val raw = client.get(ApiPaths.appPath("/ai/routing/model_group_defaults"))
        return client.convertValue(raw, object : TypeReference<RoutingModelGroupDefaultsRetrieveResult>() {})
    }

    /** Set model group default */
    suspend fun routingModelGroupDefaultsUpdate(body: AppRoutingModelGroupDefaultRequest): RoutingModelGroupDefaultsUpdateResult? {
        val raw = client.put(ApiPaths.appPath("/ai/routing/model_group_defaults"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<RoutingModelGroupDefaultsUpdateResult>() {})
    }

    /** List model groups */
    suspend fun routingModelGroupsRetrieve(model: String): RoutingModelGroupsRetrieveResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("model", model, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/routing/model_groups"), query))
        return client.convertValue(raw, object : TypeReference<RoutingModelGroupsRetrieveResult>() {})
    }

    /** List routing request traces */
    suspend fun routingRequestTracesList(cursor: String? = null, pageSize: Int? = null, q: String? = null): RoutingRequestTracesListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("cursor", cursor, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            QueryParameterSpec("q", q, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/routing/request_traces"), query))
        return client.convertValue(raw, object : TypeReference<RoutingRequestTracesListResult>() {})
    }

    /** List routing usage */
    suspend fun routingUsageRetrieve(): RoutingUsageRetrieveResult? {
        val raw = client.get(ApiPaths.appPath("/ai/routing/usage"))
        return client.convertValue(raw, object : TypeReference<RoutingUsageRetrieveResult>() {})
    }

    /** List settlements dashboard */
    suspend fun settlementsDashboardRetrieve(year: String? = null): SettlementsDashboardRetrieveResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("year", year, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/settlements/dashboard"), query))
        return client.convertValue(raw, object : TypeReference<SettlementsDashboardRetrieveResult>() {})
    }

    /** List logs */
    suspend fun usageLogsList(cursor: String? = null, pageSize: Int? = null, q: String? = null, status: String? = null, startTime: String? = null, endTime: String? = null, membershipSeatAssignmentId: String? = null): UsageLogsListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("cursor", cursor, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            QueryParameterSpec("q", q, "form", true, false, null),
            QueryParameterSpec("status", status, "form", true, false, null),
            QueryParameterSpec("start_time", startTime, "form", true, false, null),
            QueryParameterSpec("end_time", endTime, "form", true, false, null),
            QueryParameterSpec("membership_seat_assignment_id", membershipSeatAssignmentId, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/usage/logs"), query))
        return client.convertValue(raw, object : TypeReference<UsageLogsListResult>() {})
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
