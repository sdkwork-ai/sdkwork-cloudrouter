package com.sdkwork.cloudrouter.backend.api

import com.fasterxml.jackson.core.type.TypeReference
import com.fasterxml.jackson.databind.ObjectMapper
import com.fasterxml.jackson.module.kotlin.registerKotlinModule
import com.sdkwork.cloudrouter.backend.*
import com.sdkwork.cloudrouter.backend.http.HttpClient

class SystemApi(private val client: HttpClient) {

    /** List overview */
    suspend fun analyticsAdminOverviewRetrieve(timeRange: String? = null, startTime: String? = null, endTime: String? = null, rankingSize: Int? = null): AnalyticsAdminOverviewRetrieveResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("time_range", timeRange, "form", true, false, null),
            QueryParameterSpec("start_time", startTime, "form", true, false, null),
            QueryParameterSpec("end_time", endTime, "form", true, false, null),
            QueryParameterSpec("ranking_size", rankingSize, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/system/analytics/admin/overview"), query))
        return client.convertValue(raw, object : TypeReference<AnalyticsAdminOverviewRetrieveResult>() {})
    }

    /** Retrieve app settings */
    suspend fun appSettingsRetrieve(appId: String): AppSettingsRetrieveResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("app_id", appId, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/system/app/settings"), query))
        return client.convertValue(raw, object : TypeReference<AppSettingsRetrieveResult>() {})
    }

    /** Update app settings */
    suspend fun appSettingsUpdate(body: AdminAppSettingsUpdateRequest, appId: String): AppSettingsUpdateResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("app_id", appId, "form", true, false, null)
        ))
        val raw = client.patch(ApiPaths.appendQueryString(ApiPaths.backendPath("/system/app/settings"), query), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<AppSettingsUpdateResult>() {})
    }

    /** List cloud router auth settings */
    suspend fun authSettingsRetrieve(): AuthSettingsRetrieveResult? {
        val raw = client.get(ApiPaths.backendPath("/system/auth/settings"))
        return client.convertValue(raw, object : TypeReference<AuthSettingsRetrieveResult>() {})
    }

    /** Update cloud router auth settings */
    suspend fun authSettingsUpdate(body: AdminAuthSettingsUpdateRequest): AuthSettingsUpdateResult? {
        val raw = client.patch(ApiPaths.backendPath("/system/auth/settings"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<AuthSettingsUpdateResult>() {})
    }

    /** Delete instance */
    suspend fun cacheInstancesDelete(instanceName: String): Unit {
        client.delete(ApiPaths.backendPath("/system/cache/instances/${serializePathParameter(instanceName, PathParameterSpec("instanceName", "simple", false))}"))
    }

    /** Refresh instance */
    suspend fun cacheInstancesRefresh(instanceName: String): CacheInstancesRefreshResult? {
        val raw = client.post(ApiPaths.backendPath("/system/cache/instances/${serializePathParameter(instanceName, PathParameterSpec("instanceName", "simple", false))}/refresh"), null)
        return client.convertValue(raw, object : TypeReference<CacheInstancesRefreshResult>() {})
    }

    /** Delete namespace */
    suspend fun cacheNamespacesDelete(namespace: String): Unit {
        client.delete(ApiPaths.backendPath("/system/cache/namespaces/${serializePathParameter(namespace, PathParameterSpec("namespace", "simple", false))}"))
    }

    /** List keys */
    suspend fun cacheNamespacesKeysList(namespace: String, pageSize: Int? = null, cursor: String? = null): CacheNamespacesKeysListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            QueryParameterSpec("cursor", cursor, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/system/cache/namespaces/${serializePathParameter(namespace, PathParameterSpec("namespace", "simple", false))}/keys"), query))
        return client.convertValue(raw, object : TypeReference<CacheNamespacesKeysListResult>() {})
    }

    /** Delete key */
    suspend fun cacheNamespacesKeysDelete(namespace: String, key: String): Unit {
        client.delete(ApiPaths.backendPath("/system/cache/namespaces/${serializePathParameter(namespace, PathParameterSpec("namespace", "simple", false))}/keys/${serializePathParameter(key, PathParameterSpec("key", "simple", false))}"))
    }

    /** Refresh namespace */
    suspend fun cacheNamespacesRefresh(namespace: String): CacheNamespacesRefreshResult? {
        val raw = client.post(ApiPaths.backendPath("/system/cache/namespaces/${serializePathParameter(namespace, PathParameterSpec("namespace", "simple", false))}/refresh"), null)
        return client.convertValue(raw, object : TypeReference<CacheNamespacesRefreshResult>() {})
    }

    /** List overview */
    suspend fun cacheOverviewRetrieve(): CacheOverviewRetrieveResult? {
        val raw = client.get(ApiPaths.backendPath("/system/cache/overview"))
        return client.convertValue(raw, object : TypeReference<CacheOverviewRetrieveResult>() {})
    }

    /** Refresh all */
    suspend fun cacheRefresh(): CacheRefreshResult? {
        val raw = client.post(ApiPaths.backendPath("/system/cache/refresh"), null)
        return client.convertValue(raw, object : TypeReference<CacheRefreshResult>() {})
    }

    /** List chain policy */
    suspend fun chainsPolicyRetrieve(): ChainsPolicyRetrieveResult? {
        val raw = client.get(ApiPaths.backendPath("/system/chains/policy"))
        return client.convertValue(raw, object : TypeReference<ChainsPolicyRetrieveResult>() {})
    }

    /** Update chain policy */
    suspend fun chainsPolicyUpdate(body: ChainPolicyInput): ChainsPolicyUpdateResult? {
        val raw = client.patch(ApiPaths.backendPath("/system/chains/policy"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<ChainsPolicyUpdateResult>() {})
    }

    /** List API key chain policy */
    suspend fun chainsPolicyApiKeyRetrieve(apiKeyId: String): ChainsPolicyApiKeyRetrieveResult? {
        val raw = client.get(ApiPaths.backendPath("/system/chains/policy/keys/${serializePathParameter(apiKeyId, PathParameterSpec("apiKeyId", "simple", false))}"))
        return client.convertValue(raw, object : TypeReference<ChainsPolicyApiKeyRetrieveResult>() {})
    }

    /** List dashboard data */
    suspend fun dashboardAdminOverviewRetrieve(): DashboardAdminOverviewRetrieveResult? {
        val raw = client.get(ApiPaths.backendPath("/system/dashboard/admin/overview"))
        return client.convertValue(raw, object : TypeReference<DashboardAdminOverviewRetrieveResult>() {})
    }

    /** List firewalls */
    suspend fun firewallsRulesList(page: Int? = null, pageSize: Int? = null, q: String? = null): FirewallsRulesListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            QueryParameterSpec("q", q, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/system/firewalls/rules"), query))
        return client.convertValue(raw, object : TypeReference<FirewallsRulesListResult>() {})
    }

    /** Create firewall */
    suspend fun firewallsRulesCreate(body: AdminFirewallRuleCreateRequest): FirewallsRulesCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/system/firewalls/rules"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<FirewallsRulesCreateResult>() {})
    }

    /** Delete firewall */
    suspend fun firewallsRulesDelete(ruleId: String): Unit {
        client.delete(ApiPaths.backendPath("/system/firewalls/rules/${serializePathParameter(ruleId, PathParameterSpec("ruleId", "simple", false))}"))
    }

    /** List installation status */
    suspend fun installationStatusRetrieve(): InstallationStatusRetrieveResult? {
        val raw = client.get(ApiPaths.backendPath("/system/installation/status"))
        return client.convertValue(raw, object : TypeReference<InstallationStatusRetrieveResult>() {})
    }

    /** List alerts */
    suspend fun monitorAlertsList(page: Int? = null, pageSize: Int? = null, q: String? = null): MonitorAlertsListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            QueryParameterSpec("q", q, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/system/monitor/alerts"), query))
        return client.convertValue(raw, object : TypeReference<MonitorAlertsListResult>() {})
    }

    /** List nodes */
    suspend fun monitorNodesList(page: Int? = null, pageSize: Int? = null, q: String? = null): MonitorNodesListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            QueryParameterSpec("q", q, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/system/monitor/nodes"), query))
        return client.convertValue(raw, object : TypeReference<MonitorNodesListResult>() {})
    }

    /** List performance data */
    suspend fun monitorPerformanceList(page: Int? = null, pageSize: Int? = null, q: String? = null): MonitorPerformanceListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            QueryParameterSpec("q", q, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/system/monitor/performance"), query))
        return client.convertValue(raw, object : TypeReference<MonitorPerformanceListResult>() {})
    }

    /** List token limits */
    suspend fun rateLimitsApiKeysList(page: Int? = null, pageSize: Int? = null, q: String? = null): RateLimitsApiKeysListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            QueryParameterSpec("q", q, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/system/rate_limits/api_keys"), query))
        return client.convertValue(raw, object : TypeReference<RateLimitsApiKeysListResult>() {})
    }

    /** Create token limit */
    suspend fun rateLimitsApiKeysCreate(body: AdminTokenLimitCreateRequest): RateLimitsApiKeysCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/system/rate_limits/api_keys"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<RateLimitsApiKeysCreateResult>() {})
    }

    /** List IP limits */
    suspend fun rateLimitsIpList(page: Int? = null, pageSize: Int? = null, q: String? = null): RateLimitsIpListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            QueryParameterSpec("q", q, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/system/rate_limits/ip"), query))
        return client.convertValue(raw, object : TypeReference<RateLimitsIpListResult>() {})
    }

    /** Create IP limit */
    suspend fun rateLimitsIpCreate(body: AdminIpLimitCreateRequest): RateLimitsIpCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/system/rate_limits/ip"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<RateLimitsIpCreateResult>() {})
    }

    /** List model limits */
    suspend fun rateLimitsModelsList(page: Int? = null, pageSize: Int? = null, q: String? = null): RateLimitsModelsListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            QueryParameterSpec("q", q, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/system/rate_limits/models"), query))
        return client.convertValue(raw, object : TypeReference<RateLimitsModelsListResult>() {})
    }

    /** Create model limit */
    suspend fun rateLimitsModelsCreate(body: AdminModelLimitCreateRequest): RateLimitsModelsCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/system/rate_limits/models"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<RateLimitsModelsCreateResult>() {})
    }

    /** List logs */
    suspend fun recordsList(cursor: String? = null, pageSize: Int? = null, user: String? = null, token: String? = null, model: String? = null, seatId: String? = null, enterpriseOrderId: String? = null, membershipSeatAssignmentId: String? = null): RecordsListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("cursor", cursor, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            QueryParameterSpec("user", user, "form", true, false, null),
            QueryParameterSpec("token", token, "form", true, false, null),
            QueryParameterSpec("model", model, "form", true, false, null),
            QueryParameterSpec("seat_id", seatId, "form", true, false, null),
            QueryParameterSpec("enterprise_order_id", enterpriseOrderId, "form", true, false, null),
            QueryParameterSpec("membership_seat_assignment_id", membershipSeatAssignmentId, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/system/records"), query))
        return client.convertValue(raw, object : TypeReference<RecordsListResult>() {})
    }

    /** List seat summary */
    suspend fun recordsSummaryRetrieve(user: String? = null, seatId: String? = null, enterpriseOrderId: String? = null, membershipSeatAssignmentId: String? = null): RecordsSummaryRetrieveResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("user", user, "form", true, false, null),
            QueryParameterSpec("seat_id", seatId, "form", true, false, null),
            QueryParameterSpec("enterprise_order_id", enterpriseOrderId, "form", true, false, null),
            QueryParameterSpec("membership_seat_assignment_id", membershipSeatAssignmentId, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/system/records/summary"), query))
        return client.convertValue(raw, object : TypeReference<RecordsSummaryRetrieveResult>() {})
    }

    /** List settings */
    suspend fun runtimeRegionSettingsRetrieve(): RuntimeRegionSettingsRetrieveResult? {
        val raw = client.get(ApiPaths.backendPath("/system/runtime_region/settings"))
        return client.convertValue(raw, object : TypeReference<RuntimeRegionSettingsRetrieveResult>() {})
    }

    /** Update settings */
    suspend fun runtimeRegionSettingsUpdate(body: AdminRuntimeRegionSettingsUpdateRequest): RuntimeRegionSettingsUpdateResult? {
        val raw = client.patch(ApiPaths.backendPath("/system/runtime_region/settings"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<RuntimeRegionSettingsUpdateResult>() {})
    }

    /** List nodes */
    suspend fun serviceNodesList(q: String? = null, status: String? = null, page: Int? = null, pageSize: Int? = null): ServiceNodesListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("q", q, "form", true, false, null),
            QueryParameterSpec("status", status, "form", true, false, null),
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/system/service_nodes"), query))
        return client.convertValue(raw, object : TypeReference<ServiceNodesListResult>() {})
    }

    /** Create node */
    suspend fun serviceNodesCreate(body: AdminServiceNodeCreateRequest): ServiceNodesCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/system/service_nodes"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<ServiceNodesCreateResult>() {})
    }

    /** Delete node */
    suspend fun serviceNodesDelete(nodeId: String): Unit {
        client.delete(ApiPaths.backendPath("/system/service_nodes/${serializePathParameter(nodeId, PathParameterSpec("nodeId", "simple", false))}"))
    }

    /** Update node */
    suspend fun serviceNodesUpdate(nodeId: String, body: AdminServiceNodeUpdateRequest): ServiceNodesUpdateResult? {
        val raw = client.put(ApiPaths.backendPath("/system/service_nodes/${serializePathParameter(nodeId, PathParameterSpec("nodeId", "simple", false))}"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<ServiceNodesUpdateResult>() {})
    }

    /** Update node status */
    suspend fun serviceNodesStatusUpdate(nodeId: String, body: AdminServiceNodeStatusUpdateRequest): ServiceNodesStatusUpdateResult? {
        val raw = client.put(ApiPaths.backendPath("/system/service_nodes/${serializePathParameter(nodeId, PathParameterSpec("nodeId", "simple", false))}/status"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<ServiceNodesStatusUpdateResult>() {})
    }

    /** List instances */
    suspend fun serviceRegistryList(service: String? = null, q: String? = null, page: Int? = null, pageSize: Int? = null): ServiceRegistryListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("service", service, "form", true, false, null),
            QueryParameterSpec("q", q, "form", true, false, null),
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/system/service_registry/instances"), query))
        return client.convertValue(raw, object : TypeReference<ServiceRegistryListResult>() {})
    }

    /** Register instance */
    suspend fun serviceRegistryInstancesCreate(body: AdminRegistryRegisterRequest): ServiceRegistryInstancesCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/system/service_registry/instances"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<ServiceRegistryInstancesCreateResult>() {})
    }

    /** Deregister instance */
    suspend fun serviceRegistryInstancesDelete(serviceName: String, instanceId: String): Unit {
        client.delete(ApiPaths.backendPath("/system/service_registry/instances/${serializePathParameter(serviceName, PathParameterSpec("serviceName", "simple", false))}/${serializePathParameter(instanceId, PathParameterSpec("instanceId", "simple", false))}"))
    }

    /** Renew instance */
    suspend fun serviceRegistryInstancesRenewUpdate(serviceName: String, instanceId: String, body: AdminRegistryRenewRequest): ServiceRegistryInstancesRenewUpdateResult? {
        val raw = client.put(ApiPaths.backendPath("/system/service_registry/instances/${serializePathParameter(serviceName, PathParameterSpec("serviceName", "simple", false))}/${serializePathParameter(instanceId, PathParameterSpec("instanceId", "simple", false))}/renew"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<ServiceRegistryInstancesRenewUpdateResult>() {})
    }

    /** List services */
    suspend fun serviceRegistryRetrieve(): ServiceRegistryServicesRetrieveResult? {
        val raw = client.get(ApiPaths.backendPath("/system/service_registry/services"))
        return client.convertValue(raw, object : TypeReference<ServiceRegistryServicesRetrieveResult>() {})
    }

    /** Discover service */
    suspend fun serviceRegistryDiscoverRetrieve(serviceName: String): ServiceRegistryDiscoverRetrieveResult? {
        val raw = client.get(ApiPaths.backendPath("/system/service_registry/services/${serializePathParameter(serviceName, PathParameterSpec("serviceName", "simple", false))}/discover"))
        return client.convertValue(raw, object : TypeReference<ServiceRegistryDiscoverRetrieveResult>() {})
    }

    /** List settings */
    suspend fun siteSettingsRetrieve(): SiteSettingsRetrieveResult? {
        val raw = client.get(ApiPaths.backendPath("/system/site/settings"))
        return client.convertValue(raw, object : TypeReference<SiteSettingsRetrieveResult>() {})
    }

    /** Update settings */
    suspend fun siteSettingsUpdate(body: AdminSiteSettingsUpdateRequest): SiteSettingsUpdateResult? {
        val raw = client.patch(ApiPaths.backendPath("/system/site/settings"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<SiteSettingsUpdateResult>() {})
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
