package com.sdkwork.cloudrouter.backend.api

import com.fasterxml.jackson.core.type.TypeReference
import com.fasterxml.jackson.databind.ObjectMapper
import com.fasterxml.jackson.module.kotlin.registerKotlinModule
import com.sdkwork.cloudrouter.backend.*
import com.sdkwork.cloudrouter.backend.http.HttpClient

class AiApi(private val client: HttpClient) {

    /** List agent categories */
    suspend fun agentCategoriesList(): AgentCategoriesListResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/agent_categories"))
        return client.convertValue(raw, object : TypeReference<AgentCategoriesListResult>() {})
    }

    /** Upsert agent category */
    suspend fun agentCategoriesUpdate(categoryCode: String): AgentCategoriesUpdateResult? {
        val raw = client.put(ApiPaths.backendPath("/ai/agent_categories/${serializePathParameter(categoryCode, PathParameterSpec("categoryCode", "simple", false))}"), null)
        return client.convertValue(raw, object : TypeReference<AgentCategoriesUpdateResult>() {})
    }

    /** List managed agents */
    suspend fun agentsList(): AgentsListResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/agents"))
        return client.convertValue(raw, object : TypeReference<AgentsListResult>() {})
    }

    /** Create managed agent */
    suspend fun agentsCreate(): AgentsCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/ai/agents"), null)
        return client.convertValue(raw, object : TypeReference<AgentsCreateResult>() {})
    }

    /** Retrieve managed agent */
    suspend fun agentsRetrieve(agentId: String): AgentsRetrieveResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/agents/${serializePathParameter(agentId, PathParameterSpec("agentId", "simple", false))}"))
        return client.convertValue(raw, object : TypeReference<AgentsRetrieveResult>() {})
    }

    /** Update managed agent */
    suspend fun agentsUpdate(agentId: String): AgentsUpdateResult? {
        val raw = client.patch(ApiPaths.backendPath("/ai/agents/${serializePathParameter(agentId, PathParameterSpec("agentId", "simple", false))}"), null)
        return client.convertValue(raw, object : TypeReference<AgentsUpdateResult>() {})
    }

    /** Restore managed agent */
    suspend fun agentsRestore(agentId: String): AgentsRestoreResult? {
        val raw = client.post(ApiPaths.backendPath("/ai/agents/${serializePathParameter(agentId, PathParameterSpec("agentId", "simple", false))}/restore"), null)
        return client.convertValue(raw, object : TypeReference<AgentsRestoreResult>() {})
    }

    /** Update managed agent status */
    suspend fun agentsStatusCreate(agentId: String): AgentsStatusCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/ai/agents/${serializePathParameter(agentId, PathParameterSpec("agentId", "simple", false))}/status"), null)
        return client.convertValue(raw, object : TypeReference<AgentsStatusCreateResult>() {})
    }

    /** List collection categories */
    suspend fun collectionCategoriesList(collectionKind: String? = null, status: String? = null, q: String? = null, page: Int? = null, pageSize: Int? = null): CollectionCategoriesListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("collection_kind", collectionKind, "form", true, false, null),
            QueryParameterSpec("status", status, "form", true, false, null),
            QueryParameterSpec("q", q, "form", true, false, null),
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/ai/collection_categories"), query))
        return client.convertValue(raw, object : TypeReference<CollectionCategoriesListResult>() {})
    }

    /** Create collection category */
    suspend fun collectionCategoriesCreate(body: AiCollectionCategoryCreateRequest): CollectionCategoriesCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/ai/collection_categories"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<CollectionCategoriesCreateResult>() {})
    }

    /** Initialize collection categories */
    suspend fun collectionCategoriesDefaultsCreate(): CollectionCategoriesDefaultsCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/ai/collection_categories/defaults"), null)
        return client.convertValue(raw, object : TypeReference<CollectionCategoriesDefaultsCreateResult>() {})
    }

    /** Delete collection category */
    suspend fun collectionCategoriesDelete(categoryId: String): Unit {
        client.delete(ApiPaths.backendPath("/ai/collection_categories/${serializePathParameter(categoryId, PathParameterSpec("categoryId", "simple", false))}"))
    }

    /** Update collection category */
    suspend fun collectionCategoriesUpdate(categoryId: String, body: AiCollectionCategoryUpdateRequest): CollectionCategoriesUpdateResult? {
        val raw = client.patch(ApiPaths.backendPath("/ai/collection_categories/${serializePathParameter(categoryId, PathParameterSpec("categoryId", "simple", false))}"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<CollectionCategoriesUpdateResult>() {})
    }

    /** List collections */
    suspend fun collectionsList(collectionKind: String? = null, categoryId: String? = null, publishStatus: String? = null, status: String? = null, featured: Boolean? = null, q: String? = null, page: Int? = null, pageSize: Int? = null): CollectionsListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("collection_kind", collectionKind, "form", true, false, null),
            QueryParameterSpec("category_id", categoryId, "form", true, false, null),
            QueryParameterSpec("publish_status", publishStatus, "form", true, false, null),
            QueryParameterSpec("status", status, "form", true, false, null),
            QueryParameterSpec("featured", featured, "form", true, false, null),
            QueryParameterSpec("q", q, "form", true, false, null),
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/ai/collections"), query))
        return client.convertValue(raw, object : TypeReference<CollectionsListResult>() {})
    }

    /** Create collection */
    suspend fun collectionsCreate(body: AiCollectionCreateRequest): CollectionsCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/ai/collections"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<CollectionsCreateResult>() {})
    }

    /** Delete collection */
    suspend fun collectionsDelete(collectionId: String): Unit {
        client.delete(ApiPaths.backendPath("/ai/collections/${serializePathParameter(collectionId, PathParameterSpec("collectionId", "simple", false))}"))
    }

    /** Get collection */
    suspend fun collectionsRetrieve(collectionId: String): CollectionsRetrieveResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/collections/${serializePathParameter(collectionId, PathParameterSpec("collectionId", "simple", false))}"))
        return client.convertValue(raw, object : TypeReference<CollectionsRetrieveResult>() {})
    }

    /** Update collection */
    suspend fun collectionsUpdate(collectionId: String, body: AiCollectionUpdateRequest): CollectionsUpdateResult? {
        val raw = client.patch(ApiPaths.backendPath("/ai/collections/${serializePathParameter(collectionId, PathParameterSpec("collectionId", "simple", false))}"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<CollectionsUpdateResult>() {})
    }

    /** Replace collection items */
    suspend fun collectionsItemsUpdate(collectionId: String, body: AiCollectionItemsReplaceRequest): CollectionsItemsUpdateResult? {
        val raw = client.put(ApiPaths.backendPath("/ai/collections/${serializePathParameter(collectionId, PathParameterSpec("collectionId", "simple", false))}/items"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<CollectionsItemsUpdateResult>() {})
    }

    /** List collection releases */
    suspend fun collectionsReleasesList(collectionId: String, page: Int? = null, pageSize: Int? = null): CollectionsReleasesListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/ai/collections/${serializePathParameter(collectionId, PathParameterSpec("collectionId", "simple", false))}/releases"), query))
        return client.convertValue(raw, object : TypeReference<CollectionsReleasesListResult>() {})
    }

    /** Update collection status */
    suspend fun collectionsStatusUpdate(collectionId: String, body: AiCollectionStatusUpdateRequest): CollectionsStatusUpdateResult? {
        val raw = client.put(ApiPaths.backendPath("/ai/collections/${serializePathParameter(collectionId, PathParameterSpec("collectionId", "simple", false))}/status"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<CollectionsStatusUpdateResult>() {})
    }

    /** List plugin categories */
    suspend fun pluginCategoriesList(): PluginCategoriesListResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/plugin_categories"))
        return client.convertValue(raw, object : TypeReference<PluginCategoriesListResult>() {})
    }

    /** Upsert plugin category */
    suspend fun pluginCategoriesCreate(): PluginCategoriesCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/ai/plugin_categories"), null)
        return client.convertValue(raw, object : TypeReference<PluginCategoriesCreateResult>() {})
    }

    /** List plugins */
    suspend fun pluginsList(): PluginsListResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/plugins"))
        return client.convertValue(raw, object : TypeReference<PluginsListResult>() {})
    }

    /** Create plugin */
    suspend fun pluginsCreate(): PluginsCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/ai/plugins"), null)
        return client.convertValue(raw, object : TypeReference<PluginsCreateResult>() {})
    }

    /** Delete plugin */
    suspend fun pluginsDelete(pluginKey: String): Unit {
        client.delete(ApiPaths.backendPath("/ai/plugins/${serializePathParameter(pluginKey, PathParameterSpec("pluginKey", "simple", false))}"))
    }

    /** Update plugin */
    suspend fun pluginsUpdate(pluginKey: String): PluginsUpdateResult? {
        val raw = client.put(ApiPaths.backendPath("/ai/plugins/${serializePathParameter(pluginKey, PathParameterSpec("pluginKey", "simple", false))}"), null)
        return client.convertValue(raw, object : TypeReference<PluginsUpdateResult>() {})
    }

    /** List skill capabilities */
    suspend fun skillCapabilitiesList(): SkillCapabilitiesListResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/skill_capabilities"))
        return client.convertValue(raw, object : TypeReference<SkillCapabilitiesListResult>() {})
    }

    /** Create skill capability */
    suspend fun skillCapabilitiesCreate(): SkillCapabilitiesCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/ai/skill_capabilities"), null)
        return client.convertValue(raw, object : TypeReference<SkillCapabilitiesCreateResult>() {})
    }

    /** Update skill capability */
    suspend fun skillCapabilitiesUpdate(capabilityId: String): SkillCapabilitiesUpdateResult? {
        val raw = client.patch(ApiPaths.backendPath("/ai/skill_capabilities/${serializePathParameter(capabilityId, PathParameterSpec("capabilityId", "simple", false))}"), null)
        return client.convertValue(raw, object : TypeReference<SkillCapabilitiesUpdateResult>() {})
    }

    /** List managed skill categories */
    suspend fun skillsCategoriesList(): SkillsSkillCategoriesListResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/skill_categories"))
        return client.convertValue(raw, object : TypeReference<SkillsSkillCategoriesListResult>() {})
    }

    /** Create skill category */
    suspend fun skillCategoriesCreate(): SkillCategoriesCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/ai/skill_categories"), null)
        return client.convertValue(raw, object : TypeReference<SkillCategoriesCreateResult>() {})
    }

    /** Update skill category */
    suspend fun skillCategoriesUpdate(categoryId: String): SkillCategoriesUpdateResult? {
        val raw = client.patch(ApiPaths.backendPath("/ai/skill_categories/${serializePathParameter(categoryId, PathParameterSpec("categoryId", "simple", false))}"), null)
        return client.convertValue(raw, object : TypeReference<SkillCategoriesUpdateResult>() {})
    }

    /** List managed skill packages */
    suspend fun skillsPackagesList(): SkillsSkillPackagesListResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/skill_packages"))
        return client.convertValue(raw, object : TypeReference<SkillsSkillPackagesListResult>() {})
    }

    /** Create skill package */
    suspend fun skillPackagesCreate(): SkillPackagesCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/ai/skill_packages"), null)
        return client.convertValue(raw, object : TypeReference<SkillPackagesCreateResult>() {})
    }

    /** Delete skill package */
    suspend fun skillPackagesDelete(packageId: String): Unit {
        client.delete(ApiPaths.backendPath("/ai/skill_packages/${serializePathParameter(packageId, PathParameterSpec("packageId", "simple", false))}"))
    }

    /** Update skill package */
    suspend fun skillPackagesUpdate(packageId: String): SkillPackagesUpdateResult? {
        val raw = client.patch(ApiPaths.backendPath("/ai/skill_packages/${serializePathParameter(packageId, PathParameterSpec("packageId", "simple", false))}"), null)
        return client.convertValue(raw, object : TypeReference<SkillPackagesUpdateResult>() {})
    }

    /** List package artifacts */
    suspend fun skillPackagesArtifactsList(packageId: String): SkillPackagesArtifactsListResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/skill_packages/${serializePathParameter(packageId, PathParameterSpec("packageId", "simple", false))}/artifacts"))
        return client.convertValue(raw, object : TypeReference<SkillPackagesArtifactsListResult>() {})
    }

    /** Create skill artifact */
    suspend fun skillPackagesArtifactsCreate(packageId: String): SkillPackagesArtifactsCreateResult? {
        val raw = client.post(ApiPaths.backendPath("/ai/skill_packages/${serializePathParameter(packageId, PathParameterSpec("packageId", "simple", false))}/artifacts"), null)
        return client.convertValue(raw, object : TypeReference<SkillPackagesArtifactsCreateResult>() {})
    }

    /** List upstream account groups */
    suspend fun upstreamAccountGroupsList(page: Int? = null, pageSize: Int? = null, q: String? = null): UpstreamAccountGroupsListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            QueryParameterSpec("q", q, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/ai/upstream_account_groups"), query))
        return client.convertValue(raw, object : TypeReference<UpstreamAccountGroupsListResult>() {})
    }

    /** Create upstream account group */
    suspend fun upstreamAccountGroupsCreate(body: CreateUpstreamAccountGroupRequest, idempotencyKey: String): UpstreamAccountGroupsCreateResult? {
        val requestHeaders = buildRequestHeaders(
            mapOf(
                "Idempotency-Key" to HeaderParameterSpec(idempotencyKey, "simple", false, null),
            ),
            emptyMap()
        )
        val raw = client.post(ApiPaths.backendPath("/ai/upstream_account_groups"), body, null, requestHeaders, "application/json")
        return client.convertValue(raw, object : TypeReference<UpstreamAccountGroupsCreateResult>() {})
    }

    /** Delete upstream account group */
    suspend fun upstreamAccountGroupsDelete(accountGroupId: String, ifMatch: String): Unit {
        val requestHeaders = buildRequestHeaders(
            mapOf(
                "If-Match" to HeaderParameterSpec(ifMatch, "simple", false, null),
            ),
            emptyMap()
        )
        client.delete(ApiPaths.backendPath("/ai/upstream_account_groups/${serializePathParameter(accountGroupId, PathParameterSpec("accountGroupId", "simple", false))}"), null, requestHeaders)
    }

    /** Get upstream account group */
    suspend fun upstreamAccountGroupsRetrieve(accountGroupId: String): UpstreamAccountGroupsRetrieveResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/upstream_account_groups/${serializePathParameter(accountGroupId, PathParameterSpec("accountGroupId", "simple", false))}"))
        return client.convertValue(raw, object : TypeReference<UpstreamAccountGroupsRetrieveResult>() {})
    }

    /** Update upstream account group */
    suspend fun upstreamAccountGroupsUpdate(accountGroupId: String, body: UpdateUpstreamAccountGroupRequest, ifMatch: String): UpstreamAccountGroupsUpdateResult? {
        val requestHeaders = buildRequestHeaders(
            mapOf(
                "If-Match" to HeaderParameterSpec(ifMatch, "simple", false, null),
            ),
            emptyMap()
        )
        val raw = client.patch(ApiPaths.backendPath("/ai/upstream_account_groups/${serializePathParameter(accountGroupId, PathParameterSpec("accountGroupId", "simple", false))}"), body, null, requestHeaders, "application/json")
        return client.convertValue(raw, object : TypeReference<UpstreamAccountGroupsUpdateResult>() {})
    }

    /** List upstream account group members */
    suspend fun upstreamAccountGroupsMembersList(accountGroupId: String): UpstreamAccountGroupsMembersListResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/upstream_account_groups/${serializePathParameter(accountGroupId, PathParameterSpec("accountGroupId", "simple", false))}/members"))
        return client.convertValue(raw, object : TypeReference<UpstreamAccountGroupsMembersListResult>() {})
    }

    /** Update upstream account group members */
    suspend fun upstreamAccountGroupsMembersUpdate(accountGroupId: String, body: ReplaceUpstreamAccountGroupMembersRequest, ifMatch: String): UpstreamAccountGroupsMembersUpdateResult? {
        val requestHeaders = buildRequestHeaders(
            mapOf(
                "If-Match" to HeaderParameterSpec(ifMatch, "simple", false, null),
            ),
            emptyMap()
        )
        val raw = client.put(ApiPaths.backendPath("/ai/upstream_account_groups/${serializePathParameter(accountGroupId, PathParameterSpec("accountGroupId", "simple", false))}/members"), body, null, requestHeaders, "application/json")
        return client.convertValue(raw, object : TypeReference<UpstreamAccountGroupsMembersUpdateResult>() {})
    }

    /** List upstream account group prices */
    suspend fun upstreamAccountGroupsPricesList(accountGroupId: String): UpstreamAccountGroupsPricesListResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/upstream_account_groups/${serializePathParameter(accountGroupId, PathParameterSpec("accountGroupId", "simple", false))}/prices"))
        return client.convertValue(raw, object : TypeReference<UpstreamAccountGroupsPricesListResult>() {})
    }

    /** Update upstream account group prices */
    suspend fun upstreamAccountGroupsPricesUpdate(accountGroupId: String, body: ReplaceUpstreamAccountGroupResourcePricesRequest, ifMatch: String): UpstreamAccountGroupsPricesUpdateResult? {
        val requestHeaders = buildRequestHeaders(
            mapOf(
                "If-Match" to HeaderParameterSpec(ifMatch, "simple", false, null),
            ),
            emptyMap()
        )
        val raw = client.put(ApiPaths.backendPath("/ai/upstream_account_groups/${serializePathParameter(accountGroupId, PathParameterSpec("accountGroupId", "simple", false))}/prices"), body, null, requestHeaders, "application/json")
        return client.convertValue(raw, object : TypeReference<UpstreamAccountGroupsPricesUpdateResult>() {})
    }

    /** List upstream account group resources */
    suspend fun upstreamAccountGroupsResourcesList(accountGroupId: String): UpstreamAccountGroupsResourcesListResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/upstream_account_groups/${serializePathParameter(accountGroupId, PathParameterSpec("accountGroupId", "simple", false))}/resources"))
        return client.convertValue(raw, object : TypeReference<UpstreamAccountGroupsResourcesListResult>() {})
    }

    /** Update upstream account group resources */
    suspend fun upstreamAccountGroupsResourcesUpdate(accountGroupId: String, body: ReplaceUpstreamAccountGroupResourcesRequest, ifMatch: String): UpstreamAccountGroupsResourcesUpdateResult? {
        val requestHeaders = buildRequestHeaders(
            mapOf(
                "If-Match" to HeaderParameterSpec(ifMatch, "simple", false, null),
            ),
            emptyMap()
        )
        val raw = client.put(ApiPaths.backendPath("/ai/upstream_account_groups/${serializePathParameter(accountGroupId, PathParameterSpec("accountGroupId", "simple", false))}/resources"), body, null, requestHeaders, "application/json")
        return client.convertValue(raw, object : TypeReference<UpstreamAccountGroupsResourcesUpdateResult>() {})
    }

    /** Explain upstream account group route */
    suspend fun upstreamAccountGroupsExplain(accountGroupId: String, body: ExplainUpstreamAccountGroupRouteRequest): UpstreamAccountGroupsExplainResult? {
        val raw = client.post(ApiPaths.backendPath("/ai/upstream_account_groups/${serializePathParameter(accountGroupId, PathParameterSpec("accountGroupId", "simple", false))}/route_explain"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<UpstreamAccountGroupsExplainResult>() {})
    }

    /** List upstream accounts */
    suspend fun upstreamAccountsList(page: Int? = null, pageSize: Int? = null, q: String? = null): UpstreamAccountsListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            QueryParameterSpec("q", q, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/ai/upstream_accounts"), query))
        return client.convertValue(raw, object : TypeReference<UpstreamAccountsListResult>() {})
    }

    /** Create upstream account */
    suspend fun upstreamAccountsCreate(body: CreateUpstreamAccountRequest, idempotencyKey: String): UpstreamAccountsCreateResult? {
        val requestHeaders = buildRequestHeaders(
            mapOf(
                "Idempotency-Key" to HeaderParameterSpec(idempotencyKey, "simple", false, null),
            ),
            emptyMap()
        )
        val raw = client.post(ApiPaths.backendPath("/ai/upstream_accounts"), body, null, requestHeaders, "application/json")
        return client.convertValue(raw, object : TypeReference<UpstreamAccountsCreateResult>() {})
    }

    /** Delete upstream account */
    suspend fun upstreamAccountsDelete(accountId: String, ifMatch: String): Unit {
        val requestHeaders = buildRequestHeaders(
            mapOf(
                "If-Match" to HeaderParameterSpec(ifMatch, "simple", false, null),
            ),
            emptyMap()
        )
        client.delete(ApiPaths.backendPath("/ai/upstream_accounts/${serializePathParameter(accountId, PathParameterSpec("accountId", "simple", false))}"), null, requestHeaders)
    }

    /** Get upstream account */
    suspend fun upstreamAccountsRetrieve(accountId: String): UpstreamAccountsRetrieveResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/upstream_accounts/${serializePathParameter(accountId, PathParameterSpec("accountId", "simple", false))}"))
        return client.convertValue(raw, object : TypeReference<UpstreamAccountsRetrieveResult>() {})
    }

    /** Update upstream account */
    suspend fun upstreamAccountsUpdate(accountId: String, body: UpdateUpstreamAccountRequest, ifMatch: String): UpstreamAccountsUpdateResult? {
        val requestHeaders = buildRequestHeaders(
            mapOf(
                "If-Match" to HeaderParameterSpec(ifMatch, "simple", false, null),
            ),
            emptyMap()
        )
        val raw = client.patch(ApiPaths.backendPath("/ai/upstream_accounts/${serializePathParameter(accountId, PathParameterSpec("accountId", "simple", false))}"), body, null, requestHeaders, "application/json")
        return client.convertValue(raw, object : TypeReference<UpstreamAccountsUpdateResult>() {})
    }

    /** List upstream account credentials */
    suspend fun upstreamAccountsCredentialsList(accountId: String, page: Int? = null, pageSize: Int? = null, q: String? = null): UpstreamAccountsCredentialsListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            QueryParameterSpec("q", q, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/ai/upstream_accounts/${serializePathParameter(accountId, PathParameterSpec("accountId", "simple", false))}/credentials"), query))
        return client.convertValue(raw, object : TypeReference<UpstreamAccountsCredentialsListResult>() {})
    }

    /** Create upstream account credential */
    suspend fun upstreamAccountsCredentialsCreate(accountId: String, body: CreateUpstreamAccountCredentialRequest, idempotencyKey: String): UpstreamAccountsCredentialsCreateResult? {
        val requestHeaders = buildRequestHeaders(
            mapOf(
                "Idempotency-Key" to HeaderParameterSpec(idempotencyKey, "simple", false, null),
            ),
            emptyMap()
        )
        val raw = client.post(ApiPaths.backendPath("/ai/upstream_accounts/${serializePathParameter(accountId, PathParameterSpec("accountId", "simple", false))}/credentials"), body, null, requestHeaders, "application/json")
        return client.convertValue(raw, object : TypeReference<UpstreamAccountsCredentialsCreateResult>() {})
    }

    /** Delete upstream account credential */
    suspend fun upstreamAccountsCredentialsDelete(accountId: String, credentialId: String): Unit {
        client.delete(ApiPaths.backendPath("/ai/upstream_accounts/${serializePathParameter(accountId, PathParameterSpec("accountId", "simple", false))}/credentials/${serializePathParameter(credentialId, PathParameterSpec("credentialId", "simple", false))}"))
    }

    /** Reveal upstream account credential secret */
    suspend fun upstreamAccountsCredentialsSecretsRetrieve(accountId: String, credentialId: String): UpstreamAccountsCredentialsSecretsRetrieveResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/upstream_accounts/${serializePathParameter(accountId, PathParameterSpec("accountId", "simple", false))}/credentials/${serializePathParameter(credentialId, PathParameterSpec("credentialId", "simple", false))}/secret"))
        return client.convertValue(raw, object : TypeReference<UpstreamAccountsCredentialsSecretsRetrieveResult>() {})
    }

    /** List upstream account resources */
    suspend fun upstreamAccountsResourcesList(accountId: String): UpstreamAccountsResourcesListResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/upstream_accounts/${serializePathParameter(accountId, PathParameterSpec("accountId", "simple", false))}/resources"))
        return client.convertValue(raw, object : TypeReference<UpstreamAccountsResourcesListResult>() {})
    }

    /** Update upstream account resources */
    suspend fun upstreamAccountsResourcesUpdate(accountId: String, body: ReplaceUpstreamAccountResourcesRequest, ifMatch: String): UpstreamAccountsResourcesUpdateResult? {
        val requestHeaders = buildRequestHeaders(
            mapOf(
                "If-Match" to HeaderParameterSpec(ifMatch, "simple", false, null),
            ),
            emptyMap()
        )
        val raw = client.put(ApiPaths.backendPath("/ai/upstream_accounts/${serializePathParameter(accountId, PathParameterSpec("accountId", "simple", false))}/resources"), body, null, requestHeaders, "application/json")
        return client.convertValue(raw, object : TypeReference<UpstreamAccountsResourcesUpdateResult>() {})
    }

    /** Verify upstream account */
    suspend fun upstreamAccountsVerify(accountId: String, body: VerifyUpstreamAccountRequest): UpstreamAccountsVerifyResult? {
        val raw = client.post(ApiPaths.backendPath("/ai/upstream_accounts/${serializePathParameter(accountId, PathParameterSpec("accountId", "simple", false))}/verify"), body, null, null, "application/json")
        return client.convertValue(raw, object : TypeReference<UpstreamAccountsVerifyResult>() {})
    }

    /** List upstream resource catalog */
    suspend fun upstreamResourceCatalogRetrieve(): UpstreamResourceCatalogRetrieveResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/upstream_resource_catalog"))
        return client.convertValue(raw, object : TypeReference<UpstreamResourceCatalogRetrieveResult>() {})
    }

    /** List upstream suppliers */
    suspend fun upstreamSuppliersList(page: Int? = null, pageSize: Int? = null, q: String? = null): UpstreamSuppliersListResult? {
        val query = buildQueryString(listOf(
            QueryParameterSpec("page", page, "form", true, false, null),
            QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            QueryParameterSpec("q", q, "form", true, false, null)
        ))
        val raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/ai/upstream_suppliers"), query))
        return client.convertValue(raw, object : TypeReference<UpstreamSuppliersListResult>() {})
    }

    /** Create upstream supplier */
    suspend fun upstreamSuppliersCreate(body: CreateUpstreamSupplierRequest, idempotencyKey: String): UpstreamSuppliersCreateResult? {
        val requestHeaders = buildRequestHeaders(
            mapOf(
                "Idempotency-Key" to HeaderParameterSpec(idempotencyKey, "simple", false, null),
            ),
            emptyMap()
        )
        val raw = client.post(ApiPaths.backendPath("/ai/upstream_suppliers"), body, null, requestHeaders, "application/json")
        return client.convertValue(raw, object : TypeReference<UpstreamSuppliersCreateResult>() {})
    }

    /** Delete upstream supplier */
    suspend fun upstreamSuppliersDelete(supplierId: String, ifMatch: String): Unit {
        val requestHeaders = buildRequestHeaders(
            mapOf(
                "If-Match" to HeaderParameterSpec(ifMatch, "simple", false, null),
            ),
            emptyMap()
        )
        client.delete(ApiPaths.backendPath("/ai/upstream_suppliers/${serializePathParameter(supplierId, PathParameterSpec("supplierId", "simple", false))}"), null, requestHeaders)
    }

    /** Get upstream supplier */
    suspend fun upstreamSuppliersRetrieve(supplierId: String): UpstreamSuppliersRetrieveResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/upstream_suppliers/${serializePathParameter(supplierId, PathParameterSpec("supplierId", "simple", false))}"))
        return client.convertValue(raw, object : TypeReference<UpstreamSuppliersRetrieveResult>() {})
    }

    /** Update upstream supplier */
    suspend fun upstreamSuppliersUpdate(supplierId: String, body: UpdateUpstreamSupplierRequest, ifMatch: String): UpstreamSuppliersUpdateResult? {
        val requestHeaders = buildRequestHeaders(
            mapOf(
                "If-Match" to HeaderParameterSpec(ifMatch, "simple", false, null),
            ),
            emptyMap()
        )
        val raw = client.patch(ApiPaths.backendPath("/ai/upstream_suppliers/${serializePathParameter(supplierId, PathParameterSpec("supplierId", "simple", false))}"), body, null, requestHeaders, "application/json")
        return client.convertValue(raw, object : TypeReference<UpstreamSuppliersUpdateResult>() {})
    }

    /** List upstream supplier auth methods */
    suspend fun upstreamSuppliersAuthMethodsList(supplierId: String): UpstreamSuppliersAuthMethodsListResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/upstream_suppliers/${serializePathParameter(supplierId, PathParameterSpec("supplierId", "simple", false))}/auth_methods"))
        return client.convertValue(raw, object : TypeReference<UpstreamSuppliersAuthMethodsListResult>() {})
    }

    /** Update upstream supplier auth methods */
    suspend fun upstreamSuppliersAuthMethodsUpdate(supplierId: String, body: ReplaceUpstreamSupplierAuthMethodsRequest, ifMatch: String): UpstreamSuppliersAuthMethodsUpdateResult? {
        val requestHeaders = buildRequestHeaders(
            mapOf(
                "If-Match" to HeaderParameterSpec(ifMatch, "simple", false, null),
            ),
            emptyMap()
        )
        val raw = client.put(ApiPaths.backendPath("/ai/upstream_suppliers/${serializePathParameter(supplierId, PathParameterSpec("supplierId", "simple", false))}/auth_methods"), body, null, requestHeaders, "application/json")
        return client.convertValue(raw, object : TypeReference<UpstreamSuppliersAuthMethodsUpdateResult>() {})
    }

    /** List upstream supplier endpoints */
    suspend fun upstreamSuppliersEndpointsList(supplierId: String): UpstreamSuppliersEndpointsListResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/upstream_suppliers/${serializePathParameter(supplierId, PathParameterSpec("supplierId", "simple", false))}/endpoints"))
        return client.convertValue(raw, object : TypeReference<UpstreamSuppliersEndpointsListResult>() {})
    }

    /** Update upstream supplier endpoints */
    suspend fun upstreamSuppliersEndpointsUpdate(supplierId: String, body: ReplaceUpstreamSupplierEndpointsRequest, ifMatch: String): UpstreamSuppliersEndpointsUpdateResult? {
        val requestHeaders = buildRequestHeaders(
            mapOf(
                "If-Match" to HeaderParameterSpec(ifMatch, "simple", false, null),
            ),
            emptyMap()
        )
        val raw = client.put(ApiPaths.backendPath("/ai/upstream_suppliers/${serializePathParameter(supplierId, PathParameterSpec("supplierId", "simple", false))}/endpoints"), body, null, requestHeaders, "application/json")
        return client.convertValue(raw, object : TypeReference<UpstreamSuppliersEndpointsUpdateResult>() {})
    }

    /** Get upstream supplier recharge */
    suspend fun upstreamSuppliersRechargeRetrieve(supplierId: String): UpstreamSuppliersRechargeRetrieveResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/upstream_suppliers/${serializePathParameter(supplierId, PathParameterSpec("supplierId", "simple", false))}/recharge"))
        return client.convertValue(raw, object : TypeReference<UpstreamSuppliersRechargeRetrieveResult>() {})
    }

    /** Create upstream supplier recharge order */
    suspend fun upstreamSuppliersRechargeOrdersCreate(supplierId: String, body: CreateUpstreamSupplierRechargeOrderRequest, idempotencyKey: String): UpstreamSuppliersRechargeOrdersCreateResult? {
        val requestHeaders = buildRequestHeaders(
            mapOf(
                "Idempotency-Key" to HeaderParameterSpec(idempotencyKey, "simple", false, null),
            ),
            emptyMap()
        )
        val raw = client.post(ApiPaths.backendPath("/ai/upstream_suppliers/${serializePathParameter(supplierId, PathParameterSpec("supplierId", "simple", false))}/recharge/orders"), body, null, requestHeaders, "application/json")
        return client.convertValue(raw, object : TypeReference<UpstreamSuppliersRechargeOrdersCreateResult>() {})
    }

    /** Get upstream supplier recharge order */
    suspend fun upstreamSuppliersRechargeOrdersRetrieve(supplierId: String, orderId: String): UpstreamSuppliersRechargeOrdersRetrieveResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/upstream_suppliers/${serializePathParameter(supplierId, PathParameterSpec("supplierId", "simple", false))}/recharge/orders/${serializePathParameter(orderId, PathParameterSpec("orderId", "simple", false))}"))
        return client.convertValue(raw, object : TypeReference<UpstreamSuppliersRechargeOrdersRetrieveResult>() {})
    }

    /** List upstream supplier resources */
    suspend fun upstreamSuppliersResourcesList(supplierId: String): UpstreamSuppliersResourcesListResult? {
        val raw = client.get(ApiPaths.backendPath("/ai/upstream_suppliers/${serializePathParameter(supplierId, PathParameterSpec("supplierId", "simple", false))}/resources"))
        return client.convertValue(raw, object : TypeReference<UpstreamSuppliersResourcesListResult>() {})
    }

    /** Update upstream supplier resources */
    suspend fun upstreamSuppliersResourcesUpdate(supplierId: String, body: ReplaceUpstreamSupplierResourcesRequest, ifMatch: String): UpstreamSuppliersResourcesUpdateResult? {
        val requestHeaders = buildRequestHeaders(
            mapOf(
                "If-Match" to HeaderParameterSpec(ifMatch, "simple", false, null),
            ),
            emptyMap()
        )
        val raw = client.put(ApiPaths.backendPath("/ai/upstream_suppliers/${serializePathParameter(supplierId, PathParameterSpec("supplierId", "simple", false))}/resources"), body, null, requestHeaders, "application/json")
        return client.convertValue(raw, object : TypeReference<UpstreamSuppliersResourcesUpdateResult>() {})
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

    private data class HeaderParameterSpec(val value: Any?, val style: String, val explode: Boolean, val contentType: String?)

    private val headerObjectMapper = ObjectMapper().registerKotlinModule()

    private fun buildRequestHeaders(headers: Map<String, HeaderParameterSpec>, cookies: Map<String, HeaderParameterSpec>): Map<String, String>? {
        val requestHeaders = linkedMapOf<String, String>()
        headers.forEach { (name, parameter) ->
            serializeParameterValue(parameter)?.let { requestHeaders[name] = it }
        }

        val cookieHeader = buildCookieHeader(cookies)
        if (cookieHeader.isNotEmpty()) {
            requestHeaders["Cookie"] = requestHeaders["Cookie"]?.let { "$it; $cookieHeader" } ?: cookieHeader
        }

        return requestHeaders.takeIf { it.isNotEmpty() }
    }

    private fun buildCookieHeader(cookies: Map<String, HeaderParameterSpec>): String {
        return cookies.mapNotNull { (name, parameter) ->
            serializeParameterValue(parameter)?.let {
                java.net.URLEncoder.encode(name, java.nio.charset.StandardCharsets.UTF_8) + "=" +
                    java.net.URLEncoder.encode(it, java.nio.charset.StandardCharsets.UTF_8)
            }
        }.joinToString("; ")
    }

    private fun serializeParameterValue(parameter: HeaderParameterSpec?): String? {
        val value = parameter?.value ?: return null
        if (!parameter.contentType.isNullOrBlank()) {
            return headerObjectMapper.writeValueAsString(value)
        }
        return when (value) {
            is Iterable<*> -> value.mapNotNull { it?.toString() }.joinToString(",")
            is Map<*, *> -> value.mapNotNull { (key, item) ->
                if (item == null) {
                    null
                } else if (parameter.explode) {
                    "$key=$item"
                } else {
                    listOf(key.toString(), item.toString()).joinToString(",")
                }
            }.joinToString(",")
            else -> value.toString()
        }
    }
}
