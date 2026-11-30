import Foundation

public class AiApi {
    private let client: HttpClient

    public init(client: HttpClient) {
        self.client = client
    }

    /// List agent categories
    public func agentCategoriesList() async throws -> AgentCategoriesListResult? {
        return try await client.get(ApiPaths.backendPath("/ai/agent_categories"), responseType: AgentCategoriesListResult.self)
    }

    /// Upsert agent category
    public func agentCategoriesUpdate(categoryCode: String) async throws -> AgentCategoriesUpdateResult? {
        return try await client.put(ApiPaths.backendPath("/ai/agent_categories/\(serializePathParameter(categoryCode, PathParameterSpec(name: "categoryCode", style: "simple", explode: false)))"), body: nil, responseType: AgentCategoriesUpdateResult.self)
    }

    /// List managed agents
    public func agentsList() async throws -> AgentsListResult? {
        return try await client.get(ApiPaths.backendPath("/ai/agents"), responseType: AgentsListResult.self)
    }

    /// Create managed agent
    public func agentsCreate() async throws -> AgentsCreateResult? {
        return try await client.post(ApiPaths.backendPath("/ai/agents"), body: nil, responseType: AgentsCreateResult.self)
    }

    /// Retrieve managed agent
    public func agentsRetrieve(agentId: String) async throws -> AgentsRetrieveResult? {
        return try await client.get(ApiPaths.backendPath("/ai/agents/\(serializePathParameter(agentId, PathParameterSpec(name: "agentId", style: "simple", explode: false)))"), responseType: AgentsRetrieveResult.self)
    }

    /// Update managed agent
    public func agentsUpdate(agentId: String) async throws -> AgentsUpdateResult? {
        return try await client.patch(ApiPaths.backendPath("/ai/agents/\(serializePathParameter(agentId, PathParameterSpec(name: "agentId", style: "simple", explode: false)))"), body: nil, responseType: AgentsUpdateResult.self)
    }

    /// Restore managed agent
    public func agentsRestore(agentId: String) async throws -> AgentsRestoreResult? {
        return try await client.post(ApiPaths.backendPath("/ai/agents/\(serializePathParameter(agentId, PathParameterSpec(name: "agentId", style: "simple", explode: false)))/restore"), body: nil, responseType: AgentsRestoreResult.self)
    }

    /// Update managed agent status
    public func agentsStatusCreate(agentId: String) async throws -> AgentsStatusCreateResult? {
        return try await client.post(ApiPaths.backendPath("/ai/agents/\(serializePathParameter(agentId, PathParameterSpec(name: "agentId", style: "simple", explode: false)))/status"), body: nil, responseType: AgentsStatusCreateResult.self)
    }

    /// List collection categories
    public func collectionCategoriesList(collectionKind: String? = nil, status: String? = nil, q: String? = nil, page: Int? = nil, pageSize: Int? = nil) async throws -> CollectionCategoriesListResult? {
        let query = buildQueryString([
            QueryParameterSpec(name: "collection_kind", value: collectionKind, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "status", value: status, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "q", value: q, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page", value: page, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page_size", value: pageSize, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/ai/collection_categories"), query), responseType: CollectionCategoriesListResult.self)
    }

    /// Create collection category
    public func collectionCategoriesCreate(body: AiCollectionCategoryCreateRequest) async throws -> CollectionCategoriesCreateResult? {
        return try await client.post(ApiPaths.backendPath("/ai/collection_categories"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: CollectionCategoriesCreateResult.self)
    }

    /// Initialize collection categories
    public func collectionCategoriesDefaultsCreate() async throws -> CollectionCategoriesDefaultsCreateResult? {
        return try await client.post(ApiPaths.backendPath("/ai/collection_categories/defaults"), body: nil, responseType: CollectionCategoriesDefaultsCreateResult.self)
    }

    /// Delete collection category
    public func collectionCategoriesDelete(categoryId: String) async throws -> Void {
        _ = try await client.delete(ApiPaths.backendPath("/ai/collection_categories/\(serializePathParameter(categoryId, PathParameterSpec(name: "categoryId", style: "simple", explode: false)))"))
    }

    /// Update collection category
    public func collectionCategoriesUpdate(categoryId: String, body: AiCollectionCategoryUpdateRequest) async throws -> CollectionCategoriesUpdateResult? {
        return try await client.patch(ApiPaths.backendPath("/ai/collection_categories/\(serializePathParameter(categoryId, PathParameterSpec(name: "categoryId", style: "simple", explode: false)))"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: CollectionCategoriesUpdateResult.self)
    }

    /// List collections
    public func collectionsList(collectionKind: String? = nil, categoryId: String? = nil, publishStatus: String? = nil, status: String? = nil, featured: Bool? = nil, q: String? = nil, page: Int? = nil, pageSize: Int? = nil) async throws -> CollectionsListResult? {
        let query = buildQueryString([
            QueryParameterSpec(name: "collection_kind", value: collectionKind, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "category_id", value: categoryId, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "publish_status", value: publishStatus, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "status", value: status, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "featured", value: featured, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "q", value: q, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page", value: page, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page_size", value: pageSize, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/ai/collections"), query), responseType: CollectionsListResult.self)
    }

    /// Create collection
    public func collectionsCreate(body: AiCollectionCreateRequest) async throws -> CollectionsCreateResult? {
        return try await client.post(ApiPaths.backendPath("/ai/collections"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: CollectionsCreateResult.self)
    }

    /// Delete collection
    public func collectionsDelete(collectionId: String) async throws -> Void {
        _ = try await client.delete(ApiPaths.backendPath("/ai/collections/\(serializePathParameter(collectionId, PathParameterSpec(name: "collectionId", style: "simple", explode: false)))"))
    }

    /// Get collection
    public func collectionsRetrieve(collectionId: String) async throws -> CollectionsRetrieveResult? {
        return try await client.get(ApiPaths.backendPath("/ai/collections/\(serializePathParameter(collectionId, PathParameterSpec(name: "collectionId", style: "simple", explode: false)))"), responseType: CollectionsRetrieveResult.self)
    }

    /// Update collection
    public func collectionsUpdate(collectionId: String, body: AiCollectionUpdateRequest) async throws -> CollectionsUpdateResult? {
        return try await client.patch(ApiPaths.backendPath("/ai/collections/\(serializePathParameter(collectionId, PathParameterSpec(name: "collectionId", style: "simple", explode: false)))"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: CollectionsUpdateResult.self)
    }

    /// Replace collection items
    public func collectionsItemsUpdate(collectionId: String, body: AiCollectionItemsReplaceRequest) async throws -> CollectionsItemsUpdateResult? {
        return try await client.put(ApiPaths.backendPath("/ai/collections/\(serializePathParameter(collectionId, PathParameterSpec(name: "collectionId", style: "simple", explode: false)))/items"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: CollectionsItemsUpdateResult.self)
    }

    /// List collection releases
    public func collectionsReleasesList(collectionId: String, page: Int? = nil, pageSize: Int? = nil) async throws -> CollectionsReleasesListResult? {
        let query = buildQueryString([
            QueryParameterSpec(name: "page", value: page, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page_size", value: pageSize, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/ai/collections/\(serializePathParameter(collectionId, PathParameterSpec(name: "collectionId", style: "simple", explode: false)))/releases"), query), responseType: CollectionsReleasesListResult.self)
    }

    /// Update collection status
    public func collectionsStatusUpdate(collectionId: String, body: AiCollectionStatusUpdateRequest) async throws -> CollectionsStatusUpdateResult? {
        return try await client.put(ApiPaths.backendPath("/ai/collections/\(serializePathParameter(collectionId, PathParameterSpec(name: "collectionId", style: "simple", explode: false)))/status"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: CollectionsStatusUpdateResult.self)
    }

    /// List plugin categories
    public func pluginCategoriesList() async throws -> PluginCategoriesListResult? {
        return try await client.get(ApiPaths.backendPath("/ai/plugin_categories"), responseType: PluginCategoriesListResult.self)
    }

    /// Upsert plugin category
    public func pluginCategoriesCreate() async throws -> PluginCategoriesCreateResult? {
        return try await client.post(ApiPaths.backendPath("/ai/plugin_categories"), body: nil, responseType: PluginCategoriesCreateResult.self)
    }

    /// List plugins
    public func pluginsList() async throws -> PluginsListResult? {
        return try await client.get(ApiPaths.backendPath("/ai/plugins"), responseType: PluginsListResult.self)
    }

    /// Create plugin
    public func pluginsCreate() async throws -> PluginsCreateResult? {
        return try await client.post(ApiPaths.backendPath("/ai/plugins"), body: nil, responseType: PluginsCreateResult.self)
    }

    /// Delete plugin
    public func pluginsDelete(pluginKey: String) async throws -> Void {
        _ = try await client.delete(ApiPaths.backendPath("/ai/plugins/\(serializePathParameter(pluginKey, PathParameterSpec(name: "pluginKey", style: "simple", explode: false)))"))
    }

    /// Update plugin
    public func pluginsUpdate(pluginKey: String) async throws -> PluginsUpdateResult? {
        return try await client.put(ApiPaths.backendPath("/ai/plugins/\(serializePathParameter(pluginKey, PathParameterSpec(name: "pluginKey", style: "simple", explode: false)))"), body: nil, responseType: PluginsUpdateResult.self)
    }

    /// List skill capabilities
    public func skillCapabilitiesList() async throws -> SkillCapabilitiesListResult? {
        return try await client.get(ApiPaths.backendPath("/ai/skill_capabilities"), responseType: SkillCapabilitiesListResult.self)
    }

    /// Create skill capability
    public func skillCapabilitiesCreate() async throws -> SkillCapabilitiesCreateResult? {
        return try await client.post(ApiPaths.backendPath("/ai/skill_capabilities"), body: nil, responseType: SkillCapabilitiesCreateResult.self)
    }

    /// Update skill capability
    public func skillCapabilitiesUpdate(capabilityId: String) async throws -> SkillCapabilitiesUpdateResult? {
        return try await client.patch(ApiPaths.backendPath("/ai/skill_capabilities/\(serializePathParameter(capabilityId, PathParameterSpec(name: "capabilityId", style: "simple", explode: false)))"), body: nil, responseType: SkillCapabilitiesUpdateResult.self)
    }

    /// List managed skill categories
    public func skillsCategoriesList() async throws -> SkillsSkillCategoriesListResult? {
        return try await client.get(ApiPaths.backendPath("/ai/skill_categories"), responseType: SkillsSkillCategoriesListResult.self)
    }

    /// Create skill category
    public func skillCategoriesCreate() async throws -> SkillCategoriesCreateResult? {
        return try await client.post(ApiPaths.backendPath("/ai/skill_categories"), body: nil, responseType: SkillCategoriesCreateResult.self)
    }

    /// Update skill category
    public func skillCategoriesUpdate(categoryId: String) async throws -> SkillCategoriesUpdateResult? {
        return try await client.patch(ApiPaths.backendPath("/ai/skill_categories/\(serializePathParameter(categoryId, PathParameterSpec(name: "categoryId", style: "simple", explode: false)))"), body: nil, responseType: SkillCategoriesUpdateResult.self)
    }

    /// List managed skill packages
    public func skillsPackagesList() async throws -> SkillsSkillPackagesListResult? {
        return try await client.get(ApiPaths.backendPath("/ai/skill_packages"), responseType: SkillsSkillPackagesListResult.self)
    }

    /// Create skill package
    public func skillPackagesCreate() async throws -> SkillPackagesCreateResult? {
        return try await client.post(ApiPaths.backendPath("/ai/skill_packages"), body: nil, responseType: SkillPackagesCreateResult.self)
    }

    /// Delete skill package
    public func skillPackagesDelete(packageId: String) async throws -> Void {
        _ = try await client.delete(ApiPaths.backendPath("/ai/skill_packages/\(serializePathParameter(packageId, PathParameterSpec(name: "packageId", style: "simple", explode: false)))"))
    }

    /// Update skill package
    public func skillPackagesUpdate(packageId: String) async throws -> SkillPackagesUpdateResult? {
        return try await client.patch(ApiPaths.backendPath("/ai/skill_packages/\(serializePathParameter(packageId, PathParameterSpec(name: "packageId", style: "simple", explode: false)))"), body: nil, responseType: SkillPackagesUpdateResult.self)
    }

    /// List package artifacts
    public func skillPackagesArtifactsList(packageId: String) async throws -> SkillPackagesArtifactsListResult? {
        return try await client.get(ApiPaths.backendPath("/ai/skill_packages/\(serializePathParameter(packageId, PathParameterSpec(name: "packageId", style: "simple", explode: false)))/artifacts"), responseType: SkillPackagesArtifactsListResult.self)
    }

    /// Create skill artifact
    public func skillPackagesArtifactsCreate(packageId: String) async throws -> SkillPackagesArtifactsCreateResult? {
        return try await client.post(ApiPaths.backendPath("/ai/skill_packages/\(serializePathParameter(packageId, PathParameterSpec(name: "packageId", style: "simple", explode: false)))/artifacts"), body: nil, responseType: SkillPackagesArtifactsCreateResult.self)
    }

    /// List upstream account groups
    public func upstreamAccountGroupsList(page: Int? = nil, pageSize: Int? = nil, q: String? = nil) async throws -> UpstreamAccountGroupsListResult? {
        let query = buildQueryString([
            QueryParameterSpec(name: "page", value: page, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page_size", value: pageSize, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "q", value: q, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/ai/upstream_account_groups"), query), responseType: UpstreamAccountGroupsListResult.self)
    }

    /// Create upstream account group
    public func upstreamAccountGroupsCreate(body: CreateUpstreamAccountGroupRequest, idempotencyKey: String) async throws -> UpstreamAccountGroupsCreateResult? {
        let requestHeaders = buildRequestHeaders(
            [
                "Idempotency-Key": HeaderParameterSpec(value: idempotencyKey, style: "simple", explode: false, contentType: nil),
            ],
            [:]
        )
        return try await client.post(ApiPaths.backendPath("/ai/upstream_account_groups"), body: body, params: nil, headers: requestHeaders, contentType: "application/json", responseType: UpstreamAccountGroupsCreateResult.self)
    }

    /// Delete upstream account group
    public func upstreamAccountGroupsDelete(accountGroupId: String, ifMatch: String) async throws -> Void {
        let requestHeaders = buildRequestHeaders(
            [
                "If-Match": HeaderParameterSpec(value: ifMatch, style: "simple", explode: false, contentType: nil),
            ],
            [:]
        )
        _ = try await client.delete(ApiPaths.backendPath("/ai/upstream_account_groups/\(serializePathParameter(accountGroupId, PathParameterSpec(name: "accountGroupId", style: "simple", explode: false)))"), params: nil, headers: requestHeaders)
    }

    /// Get upstream account group
    public func upstreamAccountGroupsRetrieve(accountGroupId: String) async throws -> UpstreamAccountGroupsRetrieveResult? {
        return try await client.get(ApiPaths.backendPath("/ai/upstream_account_groups/\(serializePathParameter(accountGroupId, PathParameterSpec(name: "accountGroupId", style: "simple", explode: false)))"), responseType: UpstreamAccountGroupsRetrieveResult.self)
    }

    /// Update upstream account group
    public func upstreamAccountGroupsUpdate(accountGroupId: String, body: UpdateUpstreamAccountGroupRequest, ifMatch: String) async throws -> UpstreamAccountGroupsUpdateResult? {
        let requestHeaders = buildRequestHeaders(
            [
                "If-Match": HeaderParameterSpec(value: ifMatch, style: "simple", explode: false, contentType: nil),
            ],
            [:]
        )
        return try await client.patch(ApiPaths.backendPath("/ai/upstream_account_groups/\(serializePathParameter(accountGroupId, PathParameterSpec(name: "accountGroupId", style: "simple", explode: false)))"), body: body, params: nil, headers: requestHeaders, contentType: "application/json", responseType: UpstreamAccountGroupsUpdateResult.self)
    }

    /// List upstream account group members
    public func upstreamAccountGroupsMembersList(accountGroupId: String) async throws -> UpstreamAccountGroupsMembersListResult? {
        return try await client.get(ApiPaths.backendPath("/ai/upstream_account_groups/\(serializePathParameter(accountGroupId, PathParameterSpec(name: "accountGroupId", style: "simple", explode: false)))/members"), responseType: UpstreamAccountGroupsMembersListResult.self)
    }

    /// Update upstream account group members
    public func upstreamAccountGroupsMembersUpdate(accountGroupId: String, body: ReplaceUpstreamAccountGroupMembersRequest, ifMatch: String) async throws -> UpstreamAccountGroupsMembersUpdateResult? {
        let requestHeaders = buildRequestHeaders(
            [
                "If-Match": HeaderParameterSpec(value: ifMatch, style: "simple", explode: false, contentType: nil),
            ],
            [:]
        )
        return try await client.put(ApiPaths.backendPath("/ai/upstream_account_groups/\(serializePathParameter(accountGroupId, PathParameterSpec(name: "accountGroupId", style: "simple", explode: false)))/members"), body: body, params: nil, headers: requestHeaders, contentType: "application/json", responseType: UpstreamAccountGroupsMembersUpdateResult.self)
    }

    /// List upstream account group prices
    public func upstreamAccountGroupsPricesList(accountGroupId: String) async throws -> UpstreamAccountGroupsPricesListResult? {
        return try await client.get(ApiPaths.backendPath("/ai/upstream_account_groups/\(serializePathParameter(accountGroupId, PathParameterSpec(name: "accountGroupId", style: "simple", explode: false)))/prices"), responseType: UpstreamAccountGroupsPricesListResult.self)
    }

    /// Update upstream account group prices
    public func upstreamAccountGroupsPricesUpdate(accountGroupId: String, body: ReplaceUpstreamAccountGroupResourcePricesRequest, ifMatch: String) async throws -> UpstreamAccountGroupsPricesUpdateResult? {
        let requestHeaders = buildRequestHeaders(
            [
                "If-Match": HeaderParameterSpec(value: ifMatch, style: "simple", explode: false, contentType: nil),
            ],
            [:]
        )
        return try await client.put(ApiPaths.backendPath("/ai/upstream_account_groups/\(serializePathParameter(accountGroupId, PathParameterSpec(name: "accountGroupId", style: "simple", explode: false)))/prices"), body: body, params: nil, headers: requestHeaders, contentType: "application/json", responseType: UpstreamAccountGroupsPricesUpdateResult.self)
    }

    /// List upstream account group resources
    public func upstreamAccountGroupsResourcesList(accountGroupId: String) async throws -> UpstreamAccountGroupsResourcesListResult? {
        return try await client.get(ApiPaths.backendPath("/ai/upstream_account_groups/\(serializePathParameter(accountGroupId, PathParameterSpec(name: "accountGroupId", style: "simple", explode: false)))/resources"), responseType: UpstreamAccountGroupsResourcesListResult.self)
    }

    /// Update upstream account group resources
    public func upstreamAccountGroupsResourcesUpdate(accountGroupId: String, body: ReplaceUpstreamAccountGroupResourcesRequest, ifMatch: String) async throws -> UpstreamAccountGroupsResourcesUpdateResult? {
        let requestHeaders = buildRequestHeaders(
            [
                "If-Match": HeaderParameterSpec(value: ifMatch, style: "simple", explode: false, contentType: nil),
            ],
            [:]
        )
        return try await client.put(ApiPaths.backendPath("/ai/upstream_account_groups/\(serializePathParameter(accountGroupId, PathParameterSpec(name: "accountGroupId", style: "simple", explode: false)))/resources"), body: body, params: nil, headers: requestHeaders, contentType: "application/json", responseType: UpstreamAccountGroupsResourcesUpdateResult.self)
    }

    /// Explain upstream account group route
    public func upstreamAccountGroupsExplain(accountGroupId: String, body: ExplainUpstreamAccountGroupRouteRequest) async throws -> UpstreamAccountGroupsExplainResult? {
        return try await client.post(ApiPaths.backendPath("/ai/upstream_account_groups/\(serializePathParameter(accountGroupId, PathParameterSpec(name: "accountGroupId", style: "simple", explode: false)))/route_explain"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: UpstreamAccountGroupsExplainResult.self)
    }

    /// List upstream accounts
    public func upstreamAccountsList(page: Int? = nil, pageSize: Int? = nil, q: String? = nil) async throws -> UpstreamAccountsListResult? {
        let query = buildQueryString([
            QueryParameterSpec(name: "page", value: page, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page_size", value: pageSize, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "q", value: q, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/ai/upstream_accounts"), query), responseType: UpstreamAccountsListResult.self)
    }

    /// Create upstream account
    public func upstreamAccountsCreate(body: CreateUpstreamAccountRequest, idempotencyKey: String) async throws -> UpstreamAccountsCreateResult? {
        let requestHeaders = buildRequestHeaders(
            [
                "Idempotency-Key": HeaderParameterSpec(value: idempotencyKey, style: "simple", explode: false, contentType: nil),
            ],
            [:]
        )
        return try await client.post(ApiPaths.backendPath("/ai/upstream_accounts"), body: body, params: nil, headers: requestHeaders, contentType: "application/json", responseType: UpstreamAccountsCreateResult.self)
    }

    /// Delete upstream account
    public func upstreamAccountsDelete(accountId: String, ifMatch: String) async throws -> Void {
        let requestHeaders = buildRequestHeaders(
            [
                "If-Match": HeaderParameterSpec(value: ifMatch, style: "simple", explode: false, contentType: nil),
            ],
            [:]
        )
        _ = try await client.delete(ApiPaths.backendPath("/ai/upstream_accounts/\(serializePathParameter(accountId, PathParameterSpec(name: "accountId", style: "simple", explode: false)))"), params: nil, headers: requestHeaders)
    }

    /// Get upstream account
    public func upstreamAccountsRetrieve(accountId: String) async throws -> UpstreamAccountsRetrieveResult? {
        return try await client.get(ApiPaths.backendPath("/ai/upstream_accounts/\(serializePathParameter(accountId, PathParameterSpec(name: "accountId", style: "simple", explode: false)))"), responseType: UpstreamAccountsRetrieveResult.self)
    }

    /// Update upstream account
    public func upstreamAccountsUpdate(accountId: String, body: UpdateUpstreamAccountRequest, ifMatch: String) async throws -> UpstreamAccountsUpdateResult? {
        let requestHeaders = buildRequestHeaders(
            [
                "If-Match": HeaderParameterSpec(value: ifMatch, style: "simple", explode: false, contentType: nil),
            ],
            [:]
        )
        return try await client.patch(ApiPaths.backendPath("/ai/upstream_accounts/\(serializePathParameter(accountId, PathParameterSpec(name: "accountId", style: "simple", explode: false)))"), body: body, params: nil, headers: requestHeaders, contentType: "application/json", responseType: UpstreamAccountsUpdateResult.self)
    }

    /// List upstream account credentials
    public func upstreamAccountsCredentialsList(accountId: String, page: Int? = nil, pageSize: Int? = nil, q: String? = nil) async throws -> UpstreamAccountsCredentialsListResult? {
        let query = buildQueryString([
            QueryParameterSpec(name: "page", value: page, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page_size", value: pageSize, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "q", value: q, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/ai/upstream_accounts/\(serializePathParameter(accountId, PathParameterSpec(name: "accountId", style: "simple", explode: false)))/credentials"), query), responseType: UpstreamAccountsCredentialsListResult.self)
    }

    /// Create upstream account credential
    public func upstreamAccountsCredentialsCreate(accountId: String, body: CreateUpstreamAccountCredentialRequest, idempotencyKey: String) async throws -> UpstreamAccountsCredentialsCreateResult? {
        let requestHeaders = buildRequestHeaders(
            [
                "Idempotency-Key": HeaderParameterSpec(value: idempotencyKey, style: "simple", explode: false, contentType: nil),
            ],
            [:]
        )
        return try await client.post(ApiPaths.backendPath("/ai/upstream_accounts/\(serializePathParameter(accountId, PathParameterSpec(name: "accountId", style: "simple", explode: false)))/credentials"), body: body, params: nil, headers: requestHeaders, contentType: "application/json", responseType: UpstreamAccountsCredentialsCreateResult.self)
    }

    /// Delete upstream account credential
    public func upstreamAccountsCredentialsDelete(accountId: String, credentialId: String) async throws -> Void {
        _ = try await client.delete(ApiPaths.backendPath("/ai/upstream_accounts/\(serializePathParameter(accountId, PathParameterSpec(name: "accountId", style: "simple", explode: false)))/credentials/\(serializePathParameter(credentialId, PathParameterSpec(name: "credentialId", style: "simple", explode: false)))"))
    }

    /// Reveal upstream account credential secret
    public func upstreamAccountsCredentialsSecretsRetrieve(accountId: String, credentialId: String) async throws -> UpstreamAccountsCredentialsSecretsRetrieveResult? {
        return try await client.get(ApiPaths.backendPath("/ai/upstream_accounts/\(serializePathParameter(accountId, PathParameterSpec(name: "accountId", style: "simple", explode: false)))/credentials/\(serializePathParameter(credentialId, PathParameterSpec(name: "credentialId", style: "simple", explode: false)))/secret"), responseType: UpstreamAccountsCredentialsSecretsRetrieveResult.self)
    }

    /// List upstream account resources
    public func upstreamAccountsResourcesList(accountId: String) async throws -> UpstreamAccountsResourcesListResult? {
        return try await client.get(ApiPaths.backendPath("/ai/upstream_accounts/\(serializePathParameter(accountId, PathParameterSpec(name: "accountId", style: "simple", explode: false)))/resources"), responseType: UpstreamAccountsResourcesListResult.self)
    }

    /// Update upstream account resources
    public func upstreamAccountsResourcesUpdate(accountId: String, body: ReplaceUpstreamAccountResourcesRequest, ifMatch: String) async throws -> UpstreamAccountsResourcesUpdateResult? {
        let requestHeaders = buildRequestHeaders(
            [
                "If-Match": HeaderParameterSpec(value: ifMatch, style: "simple", explode: false, contentType: nil),
            ],
            [:]
        )
        return try await client.put(ApiPaths.backendPath("/ai/upstream_accounts/\(serializePathParameter(accountId, PathParameterSpec(name: "accountId", style: "simple", explode: false)))/resources"), body: body, params: nil, headers: requestHeaders, contentType: "application/json", responseType: UpstreamAccountsResourcesUpdateResult.self)
    }

    /// Verify upstream account
    public func upstreamAccountsVerify(accountId: String, body: VerifyUpstreamAccountRequest) async throws -> UpstreamAccountsVerifyResult? {
        return try await client.post(ApiPaths.backendPath("/ai/upstream_accounts/\(serializePathParameter(accountId, PathParameterSpec(name: "accountId", style: "simple", explode: false)))/verify"), body: body, params: nil, headers: nil, contentType: "application/json", responseType: UpstreamAccountsVerifyResult.self)
    }

    /// List upstream resource catalog
    public func upstreamResourceCatalogRetrieve() async throws -> UpstreamResourceCatalogRetrieveResult? {
        return try await client.get(ApiPaths.backendPath("/ai/upstream_resource_catalog"), responseType: UpstreamResourceCatalogRetrieveResult.self)
    }

    /// List upstream suppliers
    public func upstreamSuppliersList(page: Int? = nil, pageSize: Int? = nil, q: String? = nil) async throws -> UpstreamSuppliersListResult? {
        let query = buildQueryString([
            QueryParameterSpec(name: "page", value: page, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "page_size", value: pageSize, style: "form", explode: true, allowReserved: false, contentType: nil),
            QueryParameterSpec(name: "q", value: q, style: "form", explode: true, allowReserved: false, contentType: nil)
        ])
        return try await client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/ai/upstream_suppliers"), query), responseType: UpstreamSuppliersListResult.self)
    }

    /// Create upstream supplier
    public func upstreamSuppliersCreate(body: CreateUpstreamSupplierRequest, idempotencyKey: String) async throws -> UpstreamSuppliersCreateResult? {
        let requestHeaders = buildRequestHeaders(
            [
                "Idempotency-Key": HeaderParameterSpec(value: idempotencyKey, style: "simple", explode: false, contentType: nil),
            ],
            [:]
        )
        return try await client.post(ApiPaths.backendPath("/ai/upstream_suppliers"), body: body, params: nil, headers: requestHeaders, contentType: "application/json", responseType: UpstreamSuppliersCreateResult.self)
    }

    /// Delete upstream supplier
    public func upstreamSuppliersDelete(supplierId: String, ifMatch: String) async throws -> Void {
        let requestHeaders = buildRequestHeaders(
            [
                "If-Match": HeaderParameterSpec(value: ifMatch, style: "simple", explode: false, contentType: nil),
            ],
            [:]
        )
        _ = try await client.delete(ApiPaths.backendPath("/ai/upstream_suppliers/\(serializePathParameter(supplierId, PathParameterSpec(name: "supplierId", style: "simple", explode: false)))"), params: nil, headers: requestHeaders)
    }

    /// Get upstream supplier
    public func upstreamSuppliersRetrieve(supplierId: String) async throws -> UpstreamSuppliersRetrieveResult? {
        return try await client.get(ApiPaths.backendPath("/ai/upstream_suppliers/\(serializePathParameter(supplierId, PathParameterSpec(name: "supplierId", style: "simple", explode: false)))"), responseType: UpstreamSuppliersRetrieveResult.self)
    }

    /// Update upstream supplier
    public func upstreamSuppliersUpdate(supplierId: String, body: UpdateUpstreamSupplierRequest, ifMatch: String) async throws -> UpstreamSuppliersUpdateResult? {
        let requestHeaders = buildRequestHeaders(
            [
                "If-Match": HeaderParameterSpec(value: ifMatch, style: "simple", explode: false, contentType: nil),
            ],
            [:]
        )
        return try await client.patch(ApiPaths.backendPath("/ai/upstream_suppliers/\(serializePathParameter(supplierId, PathParameterSpec(name: "supplierId", style: "simple", explode: false)))"), body: body, params: nil, headers: requestHeaders, contentType: "application/json", responseType: UpstreamSuppliersUpdateResult.self)
    }

    /// List upstream supplier auth methods
    public func upstreamSuppliersAuthMethodsList(supplierId: String) async throws -> UpstreamSuppliersAuthMethodsListResult? {
        return try await client.get(ApiPaths.backendPath("/ai/upstream_suppliers/\(serializePathParameter(supplierId, PathParameterSpec(name: "supplierId", style: "simple", explode: false)))/auth_methods"), responseType: UpstreamSuppliersAuthMethodsListResult.self)
    }

    /// Update upstream supplier auth methods
    public func upstreamSuppliersAuthMethodsUpdate(supplierId: String, body: ReplaceUpstreamSupplierAuthMethodsRequest, ifMatch: String) async throws -> UpstreamSuppliersAuthMethodsUpdateResult? {
        let requestHeaders = buildRequestHeaders(
            [
                "If-Match": HeaderParameterSpec(value: ifMatch, style: "simple", explode: false, contentType: nil),
            ],
            [:]
        )
        return try await client.put(ApiPaths.backendPath("/ai/upstream_suppliers/\(serializePathParameter(supplierId, PathParameterSpec(name: "supplierId", style: "simple", explode: false)))/auth_methods"), body: body, params: nil, headers: requestHeaders, contentType: "application/json", responseType: UpstreamSuppliersAuthMethodsUpdateResult.self)
    }

    /// List upstream supplier endpoints
    public func upstreamSuppliersEndpointsList(supplierId: String) async throws -> UpstreamSuppliersEndpointsListResult? {
        return try await client.get(ApiPaths.backendPath("/ai/upstream_suppliers/\(serializePathParameter(supplierId, PathParameterSpec(name: "supplierId", style: "simple", explode: false)))/endpoints"), responseType: UpstreamSuppliersEndpointsListResult.self)
    }

    /// Update upstream supplier endpoints
    public func upstreamSuppliersEndpointsUpdate(supplierId: String, body: ReplaceUpstreamSupplierEndpointsRequest, ifMatch: String) async throws -> UpstreamSuppliersEndpointsUpdateResult? {
        let requestHeaders = buildRequestHeaders(
            [
                "If-Match": HeaderParameterSpec(value: ifMatch, style: "simple", explode: false, contentType: nil),
            ],
            [:]
        )
        return try await client.put(ApiPaths.backendPath("/ai/upstream_suppliers/\(serializePathParameter(supplierId, PathParameterSpec(name: "supplierId", style: "simple", explode: false)))/endpoints"), body: body, params: nil, headers: requestHeaders, contentType: "application/json", responseType: UpstreamSuppliersEndpointsUpdateResult.self)
    }

    /// Get upstream supplier recharge
    public func upstreamSuppliersRechargeRetrieve(supplierId: String) async throws -> UpstreamSuppliersRechargeRetrieveResult? {
        return try await client.get(ApiPaths.backendPath("/ai/upstream_suppliers/\(serializePathParameter(supplierId, PathParameterSpec(name: "supplierId", style: "simple", explode: false)))/recharge"), responseType: UpstreamSuppliersRechargeRetrieveResult.self)
    }

    /// Create upstream supplier recharge order
    public func upstreamSuppliersRechargeOrdersCreate(supplierId: String, body: CreateUpstreamSupplierRechargeOrderRequest, idempotencyKey: String) async throws -> UpstreamSuppliersRechargeOrdersCreateResult? {
        let requestHeaders = buildRequestHeaders(
            [
                "Idempotency-Key": HeaderParameterSpec(value: idempotencyKey, style: "simple", explode: false, contentType: nil),
            ],
            [:]
        )
        return try await client.post(ApiPaths.backendPath("/ai/upstream_suppliers/\(serializePathParameter(supplierId, PathParameterSpec(name: "supplierId", style: "simple", explode: false)))/recharge/orders"), body: body, params: nil, headers: requestHeaders, contentType: "application/json", responseType: UpstreamSuppliersRechargeOrdersCreateResult.self)
    }

    /// Get upstream supplier recharge order
    public func upstreamSuppliersRechargeOrdersRetrieve(supplierId: String, orderId: String) async throws -> UpstreamSuppliersRechargeOrdersRetrieveResult? {
        return try await client.get(ApiPaths.backendPath("/ai/upstream_suppliers/\(serializePathParameter(supplierId, PathParameterSpec(name: "supplierId", style: "simple", explode: false)))/recharge/orders/\(serializePathParameter(orderId, PathParameterSpec(name: "orderId", style: "simple", explode: false)))"), responseType: UpstreamSuppliersRechargeOrdersRetrieveResult.self)
    }

    /// List upstream supplier resources
    public func upstreamSuppliersResourcesList(supplierId: String) async throws -> UpstreamSuppliersResourcesListResult? {
        return try await client.get(ApiPaths.backendPath("/ai/upstream_suppliers/\(serializePathParameter(supplierId, PathParameterSpec(name: "supplierId", style: "simple", explode: false)))/resources"), responseType: UpstreamSuppliersResourcesListResult.self)
    }

    /// Update upstream supplier resources
    public func upstreamSuppliersResourcesUpdate(supplierId: String, body: ReplaceUpstreamSupplierResourcesRequest, ifMatch: String) async throws -> UpstreamSuppliersResourcesUpdateResult? {
        let requestHeaders = buildRequestHeaders(
            [
                "If-Match": HeaderParameterSpec(value: ifMatch, style: "simple", explode: false, contentType: nil),
            ],
            [:]
        )
        return try await client.put(ApiPaths.backendPath("/ai/upstream_suppliers/\(serializePathParameter(supplierId, PathParameterSpec(name: "supplierId", style: "simple", explode: false)))/resources"), body: body, params: nil, headers: requestHeaders, contentType: "application/json", responseType: UpstreamSuppliersResourcesUpdateResult.self)
    }

    private struct PathParameterSpec {
        let name: String
        let style: String
        let explode: Bool
    }

    private func serializePathParameter(_ value: Any?, _ spec: PathParameterSpec) -> String {
        guard let value else { return "" }
        let style = spec.style.isEmpty ? "simple" : spec.style
        if let array = value as? [Any] {
            return serializePathArray(spec.name, array, style, spec.explode)
        }
        if let object = value as? [String: Any] {
            return serializePathObject(spec.name, object, style, spec.explode)
        }
        return pathPrimitivePrefix(spec.name, style) + pathEncode(String(describing: value))
    }

    private func serializePathArray(_ name: String, _ values: [Any], _ style: String, _ explode: Bool) -> String {
        let serialized = values.map { pathEncode(String(describing: $0)) }
        if serialized.isEmpty { return pathPrefix(name, style) }
        if style == "matrix" {
            if explode {
                return serialized.map { ";\(name)=\($0)" }.joined()
            }
            return ";\(name)=" + serialized.joined(separator: ",")
        }
        let separator = explode ? "." : ","
        return pathPrefix(name, style) + serialized.joined(separator: separator)
    }

    private func serializePathObject(_ name: String, _ values: [String: Any], _ style: String, _ explode: Bool) -> String {
        var entries: [String] = []
        var exploded: [String] = []
        for (key, value) in values {
            let escapedKey = pathEncode(key)
            let escapedValue = pathEncode(String(describing: value))
            if explode {
                if style == "matrix" {
                    exploded.append(";\(escapedKey)=\(escapedValue)")
                } else {
                    exploded.append("\(escapedKey)=\(escapedValue)")
                }
            } else {
                entries.append(escapedKey)
                entries.append(escapedValue)
            }
        }
        if style == "matrix" {
            if explode {
                return exploded.joined()
            }
            return ";\(name)=" + entries.joined(separator: ",")
        }
        if explode {
            let separator = style == "label" ? "." : ","
            return pathPrefix(name, style) + exploded.joined(separator: separator)
        }
        return pathPrefix(name, style) + entries.joined(separator: ",")
    }

    private func pathPrefix(_ name: String, _ style: String) -> String {
        if style == "label" { return "." }
        if style == "matrix" { return ";\(name)" }
        return ""
    }

    private func pathPrimitivePrefix(_ name: String, _ style: String) -> String {
        style == "matrix" ? ";\(name)=" : pathPrefix(name, style)
    }

    private func pathEncode(_ value: String) -> String {
        value.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? value
    }

    private struct QueryParameterSpec {
        let name: String
        let value: Any?
        let style: String
        let explode: Bool
        let allowReserved: Bool
        let contentType: String?
    }

    private func buildQueryString(_ parameters: [QueryParameterSpec]) -> String {
        var pairs: [String] = []
        for parameter in parameters {
            appendSerializedParameter(&pairs, parameter)
        }
        return pairs.joined(separator: "&")
    }

    private func appendSerializedParameter(_ pairs: inout [String], _ parameter: QueryParameterSpec) {
        guard let value = parameter.value else { return }
        if let contentType = parameter.contentType, !contentType.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            let data = (try? JSONSerialization.data(withJSONObject: value, options: [])) ?? Data(String(describing: value).utf8)
            let json = String(data: data, encoding: .utf8) ?? String(describing: value)
            pairs.append("\(urlEncode(parameter.name))=\(encodeQueryValue(json, allowReserved: parameter.allowReserved))")
            return
        }

        let style = parameter.style.isEmpty ? "form" : parameter.style
        if style == "deepObject", let object = value as? [String: Any] {
            appendDeepObjectParameter(&pairs, name: parameter.name, values: object, allowReserved: parameter.allowReserved)
        } else if let array = value as? [Any] {
            appendArrayParameter(&pairs, name: parameter.name, values: array, style: style, explode: parameter.explode, allowReserved: parameter.allowReserved)
        } else if let object = value as? [String: Any] {
            appendObjectParameter(&pairs, name: parameter.name, values: object, style: style, explode: parameter.explode, allowReserved: parameter.allowReserved)
        } else {
            pairs.append("\(urlEncode(parameter.name))=\(encodeQueryValue(String(describing: value), allowReserved: parameter.allowReserved))")
        }
    }

    private func appendArrayParameter(
        _ pairs: inout [String],
        name: String,
        values: [Any],
        style: String,
        explode: Bool,
        allowReserved: Bool
    ) {
        let serialized = values.map { String(describing: $0) }
        guard !serialized.isEmpty else { return }
        if style == "form" && explode {
            for item in serialized {
                pairs.append("\(urlEncode(name))=\(encodeQueryValue(item, allowReserved: allowReserved))")
            }
            return
        }
        pairs.append("\(urlEncode(name))=\(encodeQueryValue(serialized.joined(separator: ","), allowReserved: allowReserved))")
    }

    private func appendObjectParameter(
        _ pairs: inout [String],
        name: String,
        values: [String: Any],
        style: String,
        explode: Bool,
        allowReserved: Bool
    ) {
        var serialized: [String] = []
        for (key, value) in values {
            if style == "form" && explode {
                pairs.append("\(urlEncode(key))=\(encodeQueryValue(String(describing: value), allowReserved: allowReserved))")
            } else {
                serialized.append(key)
                serialized.append(String(describing: value))
            }
        }
        if !serialized.isEmpty {
            pairs.append("\(urlEncode(name))=\(encodeQueryValue(serialized.joined(separator: ","), allowReserved: allowReserved))")
        }
    }

    private func appendDeepObjectParameter(_ pairs: inout [String], name: String, values: [String: Any], allowReserved: Bool) {
        for (key, value) in values {
            pairs.append("\(urlEncode("\(name)[\(key)]"))=\(encodeQueryValue(String(describing: value), allowReserved: allowReserved))")
        }
    }

    private func encodeQueryValue(_ value: String, allowReserved: Bool) -> String {
        var encoded = urlEncode(value)
        if !allowReserved { return encoded }
        [
            "%3A": ":", "%2F": "/", "%3F": "?", "%23": "#",
            "%5B": "[", "%5D": "]", "%40": "@", "%21": "!",
            "%24": "$", "%26": "&", "%27": "'", "%28": "(",
            "%29": ")", "%2A": "*", "%2B": "+", "%2C": ",",
            "%3B": ";", "%3D": "=",
        ].forEach { encoded = encoded.replacingOccurrences(of: $0.key, with: $0.value) }
        return encoded
    }

    private func urlEncode(_ value: String) -> String {
        value.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? value
    }

    private struct HeaderParameterSpec {
        let value: Any?
        let style: String
        let explode: Bool
        let contentType: String?
    }

    private func buildRequestHeaders(_ headers: [String: HeaderParameterSpec], _ cookies: [String: HeaderParameterSpec]) -> [String: String]? {
        var requestHeaders: [String: String] = [:]
        for (name, parameter) in headers {
            if let serialized = serializeParameterValue(parameter) {
                requestHeaders[name] = serialized
            }
        }

        if let cookieHeader = buildCookieHeader(cookies), !cookieHeader.isEmpty {
            requestHeaders["Cookie"] = requestHeaders["Cookie"].map { "\($0); \(cookieHeader)" } ?? cookieHeader
        }

        return requestHeaders.isEmpty ? nil : requestHeaders
    }

    private func buildCookieHeader(_ cookies: [String: HeaderParameterSpec]) -> String? {
        let pairs = cookies.compactMap { name, parameter -> String? in
            guard let serialized = serializeParameterValue(parameter) else { return nil }
            return "\(urlEncode(name))=\(urlEncode(serialized))"
        }
        return pairs.isEmpty ? nil : pairs.joined(separator: "; ")
    }

    private func serializeParameterValue(_ parameter: HeaderParameterSpec?) -> String? {
        guard let parameter, let value = parameter.value else { return nil }
        if let contentType = parameter.contentType, !contentType.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            if JSONSerialization.isValidJSONObject(value),
               let data = try? JSONSerialization.data(withJSONObject: value, options: []),
               let json = String(data: data, encoding: .utf8) {
                return json
            }
            return String(describing: value)
        }
        if let array = value as? [Any?] {
            return array.compactMap { $0.map { String(describing: $0) } }.joined(separator: ",")
        }
        if let object = value as? [String: Any] {
            var values: [String] = []
            for (key, item) in object {
                if parameter.explode {
                    values.append("\(key)=\(item)")
                } else {
                    values.append(key)
                    values.append(String(describing: item))
                }
            }
            return values.joined(separator: ",")
        }
        if let date = value as? Date {
            return ISO8601DateFormatter().string(from: date)
        }
        return String(describing: value)
    }

    private func urlEncode(_ value: String) -> String {
        value.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? value
    }
}
