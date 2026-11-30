import 'dart:convert';
import '../http/client.dart';
import '../models.dart';

import 'paths.dart';
import 'response_helpers.dart';


class AiApi {
  final HttpClient _client;

  AiApi(this._client);

  /// List agent categories
  Future<AgentCategoriesListResult?> agentCategoriesList() async {
    final response = await _client.get(ApiPaths.backendPath('/ai/agent_categories'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : AgentCategoriesListResult.fromJson(map);
    })();
  }

  /// Upsert agent category
  Future<AgentCategoriesUpdateResult?> agentCategoriesUpdate(String categoryCode) async {
    final response = await _client.put(ApiPaths.backendPath('/ai/agent_categories/${serializePathParameter(categoryCode, const PathParameterSpec('categoryCode', 'simple', false))}'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : AgentCategoriesUpdateResult.fromJson(map);
    })();
  }

  /// List managed agents
  Future<AgentsListResult?> agentsList() async {
    final response = await _client.get(ApiPaths.backendPath('/ai/agents'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : AgentsListResult.fromJson(map);
    })();
  }

  /// Create managed agent
  Future<AgentsCreateResult?> agentsCreate() async {
    final response = await _client.post(ApiPaths.backendPath('/ai/agents'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : AgentsCreateResult.fromJson(map);
    })();
  }

  /// Retrieve managed agent
  Future<AgentsRetrieveResult?> agentsRetrieve(String agentId) async {
    final response = await _client.get(ApiPaths.backendPath('/ai/agents/${serializePathParameter(agentId, const PathParameterSpec('agentId', 'simple', false))}'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : AgentsRetrieveResult.fromJson(map);
    })();
  }

  /// Update managed agent
  Future<AgentsUpdateResult?> agentsUpdate(String agentId) async {
    final response = await _client.patch(ApiPaths.backendPath('/ai/agents/${serializePathParameter(agentId, const PathParameterSpec('agentId', 'simple', false))}'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : AgentsUpdateResult.fromJson(map);
    })();
  }

  /// Restore managed agent
  Future<AgentsRestoreResult?> agentsRestore(String agentId) async {
    final response = await _client.post(ApiPaths.backendPath('/ai/agents/${serializePathParameter(agentId, const PathParameterSpec('agentId', 'simple', false))}/restore'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : AgentsRestoreResult.fromJson(map);
    })();
  }

  /// Update managed agent status
  Future<AgentsStatusCreateResult?> agentsStatusCreate(String agentId) async {
    final response = await _client.post(ApiPaths.backendPath('/ai/agents/${serializePathParameter(agentId, const PathParameterSpec('agentId', 'simple', false))}/status'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : AgentsStatusCreateResult.fromJson(map);
    })();
  }

  /// List collection categories
  Future<CollectionCategoriesListResult?> collectionCategoriesList([String? collectionKind, String? status, String? q, int? page, int? pageSize]) async {
    final query = buildQueryString([
      QueryParameterSpec('collection_kind', collectionKind, 'form', true, false, null),
      QueryParameterSpec('status', status, 'form', true, false, null),
      QueryParameterSpec('q', q, 'form', true, false, null),
      QueryParameterSpec('page', page, 'form', true, false, null),
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/ai/collection_categories'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : CollectionCategoriesListResult.fromJson(map);
    })();
  }

  /// Create collection category
  Future<CollectionCategoriesCreateResult?> collectionCategoriesCreate(AiCollectionCategoryCreateRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.backendPath('/ai/collection_categories'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : CollectionCategoriesCreateResult.fromJson(map);
    })();
  }

  /// Initialize collection categories
  Future<CollectionCategoriesDefaultsCreateResult?> collectionCategoriesDefaultsCreate() async {
    final response = await _client.post(ApiPaths.backendPath('/ai/collection_categories/defaults'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : CollectionCategoriesDefaultsCreateResult.fromJson(map);
    })();
  }

  /// Delete collection category
  Future<void> collectionCategoriesDelete(String categoryId) async {
    await _client.delete(ApiPaths.backendPath('/ai/collection_categories/${serializePathParameter(categoryId, const PathParameterSpec('categoryId', 'simple', false))}'));
  }

  /// Update collection category
  Future<CollectionCategoriesUpdateResult?> collectionCategoriesUpdate(String categoryId, AiCollectionCategoryUpdateRequest body) async {
    final payload = body.toJson();
    final response = await _client.patch(ApiPaths.backendPath('/ai/collection_categories/${serializePathParameter(categoryId, const PathParameterSpec('categoryId', 'simple', false))}'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : CollectionCategoriesUpdateResult.fromJson(map);
    })();
  }

  /// List collections
  Future<CollectionsListResult?> collectionsList([String? collectionKind, String? categoryId, String? publishStatus, String? status, bool? featured, String? q, int? page, int? pageSize]) async {
    final query = buildQueryString([
      QueryParameterSpec('collection_kind', collectionKind, 'form', true, false, null),
      QueryParameterSpec('category_id', categoryId, 'form', true, false, null),
      QueryParameterSpec('publish_status', publishStatus, 'form', true, false, null),
      QueryParameterSpec('status', status, 'form', true, false, null),
      QueryParameterSpec('featured', featured, 'form', true, false, null),
      QueryParameterSpec('q', q, 'form', true, false, null),
      QueryParameterSpec('page', page, 'form', true, false, null),
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/ai/collections'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : CollectionsListResult.fromJson(map);
    })();
  }

  /// Create collection
  Future<CollectionsCreateResult?> collectionsCreate(AiCollectionCreateRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.backendPath('/ai/collections'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : CollectionsCreateResult.fromJson(map);
    })();
  }

  /// Delete collection
  Future<void> collectionsDelete(String collectionId) async {
    await _client.delete(ApiPaths.backendPath('/ai/collections/${serializePathParameter(collectionId, const PathParameterSpec('collectionId', 'simple', false))}'));
  }

  /// Get collection
  Future<CollectionsRetrieveResult?> collectionsRetrieve(String collectionId) async {
    final response = await _client.get(ApiPaths.backendPath('/ai/collections/${serializePathParameter(collectionId, const PathParameterSpec('collectionId', 'simple', false))}'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : CollectionsRetrieveResult.fromJson(map);
    })();
  }

  /// Update collection
  Future<CollectionsUpdateResult?> collectionsUpdate(String collectionId, AiCollectionUpdateRequest body) async {
    final payload = body.toJson();
    final response = await _client.patch(ApiPaths.backendPath('/ai/collections/${serializePathParameter(collectionId, const PathParameterSpec('collectionId', 'simple', false))}'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : CollectionsUpdateResult.fromJson(map);
    })();
  }

  /// Replace collection items
  Future<CollectionsItemsUpdateResult?> collectionsItemsUpdate(String collectionId, AiCollectionItemsReplaceRequest body) async {
    final payload = body.toJson();
    final response = await _client.put(ApiPaths.backendPath('/ai/collections/${serializePathParameter(collectionId, const PathParameterSpec('collectionId', 'simple', false))}/items'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : CollectionsItemsUpdateResult.fromJson(map);
    })();
  }

  /// List collection releases
  Future<CollectionsReleasesListResult?> collectionsReleasesList(String collectionId, [int? page, int? pageSize]) async {
    final query = buildQueryString([
      QueryParameterSpec('page', page, 'form', true, false, null),
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/ai/collections/${serializePathParameter(collectionId, const PathParameterSpec('collectionId', 'simple', false))}/releases'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : CollectionsReleasesListResult.fromJson(map);
    })();
  }

  /// Update collection status
  Future<CollectionsStatusUpdateResult?> collectionsStatusUpdate(String collectionId, AiCollectionStatusUpdateRequest body) async {
    final payload = body.toJson();
    final response = await _client.put(ApiPaths.backendPath('/ai/collections/${serializePathParameter(collectionId, const PathParameterSpec('collectionId', 'simple', false))}/status'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : CollectionsStatusUpdateResult.fromJson(map);
    })();
  }

  /// List plugin categories
  Future<PluginCategoriesListResult?> pluginCategoriesList() async {
    final response = await _client.get(ApiPaths.backendPath('/ai/plugin_categories'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : PluginCategoriesListResult.fromJson(map);
    })();
  }

  /// Upsert plugin category
  Future<PluginCategoriesCreateResult?> pluginCategoriesCreate() async {
    final response = await _client.post(ApiPaths.backendPath('/ai/plugin_categories'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : PluginCategoriesCreateResult.fromJson(map);
    })();
  }

  /// List plugins
  Future<PluginsListResult?> pluginsList() async {
    final response = await _client.get(ApiPaths.backendPath('/ai/plugins'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : PluginsListResult.fromJson(map);
    })();
  }

  /// Create plugin
  Future<PluginsCreateResult?> pluginsCreate() async {
    final response = await _client.post(ApiPaths.backendPath('/ai/plugins'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : PluginsCreateResult.fromJson(map);
    })();
  }

  /// Delete plugin
  Future<void> pluginsDelete(String pluginKey) async {
    await _client.delete(ApiPaths.backendPath('/ai/plugins/${serializePathParameter(pluginKey, const PathParameterSpec('pluginKey', 'simple', false))}'));
  }

  /// Update plugin
  Future<PluginsUpdateResult?> pluginsUpdate(String pluginKey) async {
    final response = await _client.put(ApiPaths.backendPath('/ai/plugins/${serializePathParameter(pluginKey, const PathParameterSpec('pluginKey', 'simple', false))}'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : PluginsUpdateResult.fromJson(map);
    })();
  }

  /// List skill capabilities
  Future<SkillCapabilitiesListResult?> skillCapabilitiesList() async {
    final response = await _client.get(ApiPaths.backendPath('/ai/skill_capabilities'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : SkillCapabilitiesListResult.fromJson(map);
    })();
  }

  /// Create skill capability
  Future<SkillCapabilitiesCreateResult?> skillCapabilitiesCreate() async {
    final response = await _client.post(ApiPaths.backendPath('/ai/skill_capabilities'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : SkillCapabilitiesCreateResult.fromJson(map);
    })();
  }

  /// Update skill capability
  Future<SkillCapabilitiesUpdateResult?> skillCapabilitiesUpdate(String capabilityId) async {
    final response = await _client.patch(ApiPaths.backendPath('/ai/skill_capabilities/${serializePathParameter(capabilityId, const PathParameterSpec('capabilityId', 'simple', false))}'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : SkillCapabilitiesUpdateResult.fromJson(map);
    })();
  }

  /// List managed skill categories
  Future<SkillsSkillCategoriesListResult?> skillsCategoriesList() async {
    final response = await _client.get(ApiPaths.backendPath('/ai/skill_categories'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : SkillsSkillCategoriesListResult.fromJson(map);
    })();
  }

  /// Create skill category
  Future<SkillCategoriesCreateResult?> skillCategoriesCreate() async {
    final response = await _client.post(ApiPaths.backendPath('/ai/skill_categories'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : SkillCategoriesCreateResult.fromJson(map);
    })();
  }

  /// Update skill category
  Future<SkillCategoriesUpdateResult?> skillCategoriesUpdate(String categoryId) async {
    final response = await _client.patch(ApiPaths.backendPath('/ai/skill_categories/${serializePathParameter(categoryId, const PathParameterSpec('categoryId', 'simple', false))}'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : SkillCategoriesUpdateResult.fromJson(map);
    })();
  }

  /// List managed skill packages
  Future<SkillsSkillPackagesListResult?> skillsPackagesList() async {
    final response = await _client.get(ApiPaths.backendPath('/ai/skill_packages'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : SkillsSkillPackagesListResult.fromJson(map);
    })();
  }

  /// Create skill package
  Future<SkillPackagesCreateResult?> skillPackagesCreate() async {
    final response = await _client.post(ApiPaths.backendPath('/ai/skill_packages'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : SkillPackagesCreateResult.fromJson(map);
    })();
  }

  /// Delete skill package
  Future<void> skillPackagesDelete(String packageId) async {
    await _client.delete(ApiPaths.backendPath('/ai/skill_packages/${serializePathParameter(packageId, const PathParameterSpec('packageId', 'simple', false))}'));
  }

  /// Update skill package
  Future<SkillPackagesUpdateResult?> skillPackagesUpdate(String packageId) async {
    final response = await _client.patch(ApiPaths.backendPath('/ai/skill_packages/${serializePathParameter(packageId, const PathParameterSpec('packageId', 'simple', false))}'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : SkillPackagesUpdateResult.fromJson(map);
    })();
  }

  /// List package artifacts
  Future<SkillPackagesArtifactsListResult?> skillPackagesArtifactsList(String packageId) async {
    final response = await _client.get(ApiPaths.backendPath('/ai/skill_packages/${serializePathParameter(packageId, const PathParameterSpec('packageId', 'simple', false))}/artifacts'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : SkillPackagesArtifactsListResult.fromJson(map);
    })();
  }

  /// Create skill artifact
  Future<SkillPackagesArtifactsCreateResult?> skillPackagesArtifactsCreate(String packageId) async {
    final response = await _client.post(ApiPaths.backendPath('/ai/skill_packages/${serializePathParameter(packageId, const PathParameterSpec('packageId', 'simple', false))}/artifacts'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : SkillPackagesArtifactsCreateResult.fromJson(map);
    })();
  }

  /// List upstream account groups
  Future<UpstreamAccountGroupsListResult?> upstreamAccountGroupsList([int? page, int? pageSize, String? q]) async {
    final query = buildQueryString([
      QueryParameterSpec('page', page, 'form', true, false, null),
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null),
      QueryParameterSpec('q', q, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/ai/upstream_account_groups'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamAccountGroupsListResult.fromJson(map);
    })();
  }

  /// Create upstream account group
  Future<UpstreamAccountGroupsCreateResult?> upstreamAccountGroupsCreate(CreateUpstreamAccountGroupRequest body, String idempotencyKey) async {
    final requestHeaders = buildRequestHeaders(
      <String, HeaderParameterSpec>{
        'Idempotency-Key': HeaderParameterSpec(idempotencyKey, 'simple', false, null),
      },
      <String, HeaderParameterSpec>{},
    );
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.backendPath('/ai/upstream_account_groups'), body: payload, headers: requestHeaders, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamAccountGroupsCreateResult.fromJson(map);
    })();
  }

  /// Delete upstream account group
  Future<void> upstreamAccountGroupsDelete(String accountGroupId, String ifMatch) async {
    final requestHeaders = buildRequestHeaders(
      <String, HeaderParameterSpec>{
        'If-Match': HeaderParameterSpec(ifMatch, 'simple', false, null),
      },
      <String, HeaderParameterSpec>{},
    );
    await _client.delete(ApiPaths.backendPath('/ai/upstream_account_groups/${serializePathParameter(accountGroupId, const PathParameterSpec('accountGroupId', 'simple', false))}'), headers: requestHeaders);
  }

  /// Get upstream account group
  Future<UpstreamAccountGroupsRetrieveResult?> upstreamAccountGroupsRetrieve(String accountGroupId) async {
    final response = await _client.get(ApiPaths.backendPath('/ai/upstream_account_groups/${serializePathParameter(accountGroupId, const PathParameterSpec('accountGroupId', 'simple', false))}'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamAccountGroupsRetrieveResult.fromJson(map);
    })();
  }

  /// Update upstream account group
  Future<UpstreamAccountGroupsUpdateResult?> upstreamAccountGroupsUpdate(String accountGroupId, UpdateUpstreamAccountGroupRequest body, String ifMatch) async {
    final requestHeaders = buildRequestHeaders(
      <String, HeaderParameterSpec>{
        'If-Match': HeaderParameterSpec(ifMatch, 'simple', false, null),
      },
      <String, HeaderParameterSpec>{},
    );
    final payload = body.toJson();
    final response = await _client.patch(ApiPaths.backendPath('/ai/upstream_account_groups/${serializePathParameter(accountGroupId, const PathParameterSpec('accountGroupId', 'simple', false))}'), body: payload, headers: requestHeaders, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamAccountGroupsUpdateResult.fromJson(map);
    })();
  }

  /// List upstream account group members
  Future<UpstreamAccountGroupsMembersListResult?> upstreamAccountGroupsMembersList(String accountGroupId) async {
    final response = await _client.get(ApiPaths.backendPath('/ai/upstream_account_groups/${serializePathParameter(accountGroupId, const PathParameterSpec('accountGroupId', 'simple', false))}/members'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamAccountGroupsMembersListResult.fromJson(map);
    })();
  }

  /// Update upstream account group members
  Future<UpstreamAccountGroupsMembersUpdateResult?> upstreamAccountGroupsMembersUpdate(String accountGroupId, ReplaceUpstreamAccountGroupMembersRequest body, String ifMatch) async {
    final requestHeaders = buildRequestHeaders(
      <String, HeaderParameterSpec>{
        'If-Match': HeaderParameterSpec(ifMatch, 'simple', false, null),
      },
      <String, HeaderParameterSpec>{},
    );
    final payload = body.toJson();
    final response = await _client.put(ApiPaths.backendPath('/ai/upstream_account_groups/${serializePathParameter(accountGroupId, const PathParameterSpec('accountGroupId', 'simple', false))}/members'), body: payload, headers: requestHeaders, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamAccountGroupsMembersUpdateResult.fromJson(map);
    })();
  }

  /// List upstream account group prices
  Future<UpstreamAccountGroupsPricesListResult?> upstreamAccountGroupsPricesList(String accountGroupId) async {
    final response = await _client.get(ApiPaths.backendPath('/ai/upstream_account_groups/${serializePathParameter(accountGroupId, const PathParameterSpec('accountGroupId', 'simple', false))}/prices'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamAccountGroupsPricesListResult.fromJson(map);
    })();
  }

  /// Update upstream account group prices
  Future<UpstreamAccountGroupsPricesUpdateResult?> upstreamAccountGroupsPricesUpdate(String accountGroupId, ReplaceUpstreamAccountGroupResourcePricesRequest body, String ifMatch) async {
    final requestHeaders = buildRequestHeaders(
      <String, HeaderParameterSpec>{
        'If-Match': HeaderParameterSpec(ifMatch, 'simple', false, null),
      },
      <String, HeaderParameterSpec>{},
    );
    final payload = body.toJson();
    final response = await _client.put(ApiPaths.backendPath('/ai/upstream_account_groups/${serializePathParameter(accountGroupId, const PathParameterSpec('accountGroupId', 'simple', false))}/prices'), body: payload, headers: requestHeaders, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamAccountGroupsPricesUpdateResult.fromJson(map);
    })();
  }

  /// List upstream account group resources
  Future<UpstreamAccountGroupsResourcesListResult?> upstreamAccountGroupsResourcesList(String accountGroupId) async {
    final response = await _client.get(ApiPaths.backendPath('/ai/upstream_account_groups/${serializePathParameter(accountGroupId, const PathParameterSpec('accountGroupId', 'simple', false))}/resources'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamAccountGroupsResourcesListResult.fromJson(map);
    })();
  }

  /// Update upstream account group resources
  Future<UpstreamAccountGroupsResourcesUpdateResult?> upstreamAccountGroupsResourcesUpdate(String accountGroupId, ReplaceUpstreamAccountGroupResourcesRequest body, String ifMatch) async {
    final requestHeaders = buildRequestHeaders(
      <String, HeaderParameterSpec>{
        'If-Match': HeaderParameterSpec(ifMatch, 'simple', false, null),
      },
      <String, HeaderParameterSpec>{},
    );
    final payload = body.toJson();
    final response = await _client.put(ApiPaths.backendPath('/ai/upstream_account_groups/${serializePathParameter(accountGroupId, const PathParameterSpec('accountGroupId', 'simple', false))}/resources'), body: payload, headers: requestHeaders, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamAccountGroupsResourcesUpdateResult.fromJson(map);
    })();
  }

  /// Explain upstream account group route
  Future<UpstreamAccountGroupsExplainResult?> upstreamAccountGroupsExplain(String accountGroupId, ExplainUpstreamAccountGroupRouteRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.backendPath('/ai/upstream_account_groups/${serializePathParameter(accountGroupId, const PathParameterSpec('accountGroupId', 'simple', false))}/route_explain'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamAccountGroupsExplainResult.fromJson(map);
    })();
  }

  /// List upstream accounts
  Future<UpstreamAccountsListResult?> upstreamAccountsList([int? page, int? pageSize, String? q]) async {
    final query = buildQueryString([
      QueryParameterSpec('page', page, 'form', true, false, null),
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null),
      QueryParameterSpec('q', q, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/ai/upstream_accounts'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamAccountsListResult.fromJson(map);
    })();
  }

  /// Create upstream account
  Future<UpstreamAccountsCreateResult?> upstreamAccountsCreate(CreateUpstreamAccountRequest body, String idempotencyKey) async {
    final requestHeaders = buildRequestHeaders(
      <String, HeaderParameterSpec>{
        'Idempotency-Key': HeaderParameterSpec(idempotencyKey, 'simple', false, null),
      },
      <String, HeaderParameterSpec>{},
    );
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.backendPath('/ai/upstream_accounts'), body: payload, headers: requestHeaders, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamAccountsCreateResult.fromJson(map);
    })();
  }

  /// Delete upstream account
  Future<void> upstreamAccountsDelete(String accountId, String ifMatch) async {
    final requestHeaders = buildRequestHeaders(
      <String, HeaderParameterSpec>{
        'If-Match': HeaderParameterSpec(ifMatch, 'simple', false, null),
      },
      <String, HeaderParameterSpec>{},
    );
    await _client.delete(ApiPaths.backendPath('/ai/upstream_accounts/${serializePathParameter(accountId, const PathParameterSpec('accountId', 'simple', false))}'), headers: requestHeaders);
  }

  /// Get upstream account
  Future<UpstreamAccountsRetrieveResult?> upstreamAccountsRetrieve(String accountId) async {
    final response = await _client.get(ApiPaths.backendPath('/ai/upstream_accounts/${serializePathParameter(accountId, const PathParameterSpec('accountId', 'simple', false))}'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamAccountsRetrieveResult.fromJson(map);
    })();
  }

  /// Update upstream account
  Future<UpstreamAccountsUpdateResult?> upstreamAccountsUpdate(String accountId, UpdateUpstreamAccountRequest body, String ifMatch) async {
    final requestHeaders = buildRequestHeaders(
      <String, HeaderParameterSpec>{
        'If-Match': HeaderParameterSpec(ifMatch, 'simple', false, null),
      },
      <String, HeaderParameterSpec>{},
    );
    final payload = body.toJson();
    final response = await _client.patch(ApiPaths.backendPath('/ai/upstream_accounts/${serializePathParameter(accountId, const PathParameterSpec('accountId', 'simple', false))}'), body: payload, headers: requestHeaders, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamAccountsUpdateResult.fromJson(map);
    })();
  }

  /// List upstream account credentials
  Future<UpstreamAccountsCredentialsListResult?> upstreamAccountsCredentialsList(String accountId, [int? page, int? pageSize, String? q]) async {
    final query = buildQueryString([
      QueryParameterSpec('page', page, 'form', true, false, null),
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null),
      QueryParameterSpec('q', q, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/ai/upstream_accounts/${serializePathParameter(accountId, const PathParameterSpec('accountId', 'simple', false))}/credentials'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamAccountsCredentialsListResult.fromJson(map);
    })();
  }

  /// Create upstream account credential
  Future<UpstreamAccountsCredentialsCreateResult?> upstreamAccountsCredentialsCreate(String accountId, CreateUpstreamAccountCredentialRequest body, String idempotencyKey) async {
    final requestHeaders = buildRequestHeaders(
      <String, HeaderParameterSpec>{
        'Idempotency-Key': HeaderParameterSpec(idempotencyKey, 'simple', false, null),
      },
      <String, HeaderParameterSpec>{},
    );
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.backendPath('/ai/upstream_accounts/${serializePathParameter(accountId, const PathParameterSpec('accountId', 'simple', false))}/credentials'), body: payload, headers: requestHeaders, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamAccountsCredentialsCreateResult.fromJson(map);
    })();
  }

  /// Delete upstream account credential
  Future<void> upstreamAccountsCredentialsDelete(String accountId, String credentialId) async {
    await _client.delete(ApiPaths.backendPath('/ai/upstream_accounts/${serializePathParameter(accountId, const PathParameterSpec('accountId', 'simple', false))}/credentials/${serializePathParameter(credentialId, const PathParameterSpec('credentialId', 'simple', false))}'));
  }

  /// Reveal upstream account credential secret
  Future<UpstreamAccountsCredentialsSecretsRetrieveResult?> upstreamAccountsCredentialsSecretsRetrieve(String accountId, String credentialId) async {
    final response = await _client.get(ApiPaths.backendPath('/ai/upstream_accounts/${serializePathParameter(accountId, const PathParameterSpec('accountId', 'simple', false))}/credentials/${serializePathParameter(credentialId, const PathParameterSpec('credentialId', 'simple', false))}/secret'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamAccountsCredentialsSecretsRetrieveResult.fromJson(map);
    })();
  }

  /// List upstream account resources
  Future<UpstreamAccountsResourcesListResult?> upstreamAccountsResourcesList(String accountId) async {
    final response = await _client.get(ApiPaths.backendPath('/ai/upstream_accounts/${serializePathParameter(accountId, const PathParameterSpec('accountId', 'simple', false))}/resources'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamAccountsResourcesListResult.fromJson(map);
    })();
  }

  /// Update upstream account resources
  Future<UpstreamAccountsResourcesUpdateResult?> upstreamAccountsResourcesUpdate(String accountId, ReplaceUpstreamAccountResourcesRequest body, String ifMatch) async {
    final requestHeaders = buildRequestHeaders(
      <String, HeaderParameterSpec>{
        'If-Match': HeaderParameterSpec(ifMatch, 'simple', false, null),
      },
      <String, HeaderParameterSpec>{},
    );
    final payload = body.toJson();
    final response = await _client.put(ApiPaths.backendPath('/ai/upstream_accounts/${serializePathParameter(accountId, const PathParameterSpec('accountId', 'simple', false))}/resources'), body: payload, headers: requestHeaders, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamAccountsResourcesUpdateResult.fromJson(map);
    })();
  }

  /// Verify upstream account
  Future<UpstreamAccountsVerifyResult?> upstreamAccountsVerify(String accountId, VerifyUpstreamAccountRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.backendPath('/ai/upstream_accounts/${serializePathParameter(accountId, const PathParameterSpec('accountId', 'simple', false))}/verify'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamAccountsVerifyResult.fromJson(map);
    })();
  }

  /// List upstream resource catalog
  Future<UpstreamResourceCatalogRetrieveResult?> upstreamResourceCatalogRetrieve() async {
    final response = await _client.get(ApiPaths.backendPath('/ai/upstream_resource_catalog'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamResourceCatalogRetrieveResult.fromJson(map);
    })();
  }

  /// List upstream suppliers
  Future<UpstreamSuppliersListResult?> upstreamSuppliersList([int? page, int? pageSize, String? q]) async {
    final query = buildQueryString([
      QueryParameterSpec('page', page, 'form', true, false, null),
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null),
      QueryParameterSpec('q', q, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/ai/upstream_suppliers'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamSuppliersListResult.fromJson(map);
    })();
  }

  /// Create upstream supplier
  Future<UpstreamSuppliersCreateResult?> upstreamSuppliersCreate(CreateUpstreamSupplierRequest body, String idempotencyKey) async {
    final requestHeaders = buildRequestHeaders(
      <String, HeaderParameterSpec>{
        'Idempotency-Key': HeaderParameterSpec(idempotencyKey, 'simple', false, null),
      },
      <String, HeaderParameterSpec>{},
    );
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.backendPath('/ai/upstream_suppliers'), body: payload, headers: requestHeaders, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamSuppliersCreateResult.fromJson(map);
    })();
  }

  /// Delete upstream supplier
  Future<void> upstreamSuppliersDelete(String supplierId, String ifMatch) async {
    final requestHeaders = buildRequestHeaders(
      <String, HeaderParameterSpec>{
        'If-Match': HeaderParameterSpec(ifMatch, 'simple', false, null),
      },
      <String, HeaderParameterSpec>{},
    );
    await _client.delete(ApiPaths.backendPath('/ai/upstream_suppliers/${serializePathParameter(supplierId, const PathParameterSpec('supplierId', 'simple', false))}'), headers: requestHeaders);
  }

  /// Get upstream supplier
  Future<UpstreamSuppliersRetrieveResult?> upstreamSuppliersRetrieve(String supplierId) async {
    final response = await _client.get(ApiPaths.backendPath('/ai/upstream_suppliers/${serializePathParameter(supplierId, const PathParameterSpec('supplierId', 'simple', false))}'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamSuppliersRetrieveResult.fromJson(map);
    })();
  }

  /// Update upstream supplier
  Future<UpstreamSuppliersUpdateResult?> upstreamSuppliersUpdate(String supplierId, UpdateUpstreamSupplierRequest body, String ifMatch) async {
    final requestHeaders = buildRequestHeaders(
      <String, HeaderParameterSpec>{
        'If-Match': HeaderParameterSpec(ifMatch, 'simple', false, null),
      },
      <String, HeaderParameterSpec>{},
    );
    final payload = body.toJson();
    final response = await _client.patch(ApiPaths.backendPath('/ai/upstream_suppliers/${serializePathParameter(supplierId, const PathParameterSpec('supplierId', 'simple', false))}'), body: payload, headers: requestHeaders, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamSuppliersUpdateResult.fromJson(map);
    })();
  }

  /// List upstream supplier auth methods
  Future<UpstreamSuppliersAuthMethodsListResult?> upstreamSuppliersAuthMethodsList(String supplierId) async {
    final response = await _client.get(ApiPaths.backendPath('/ai/upstream_suppliers/${serializePathParameter(supplierId, const PathParameterSpec('supplierId', 'simple', false))}/auth_methods'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamSuppliersAuthMethodsListResult.fromJson(map);
    })();
  }

  /// Update upstream supplier auth methods
  Future<UpstreamSuppliersAuthMethodsUpdateResult?> upstreamSuppliersAuthMethodsUpdate(String supplierId, ReplaceUpstreamSupplierAuthMethodsRequest body, String ifMatch) async {
    final requestHeaders = buildRequestHeaders(
      <String, HeaderParameterSpec>{
        'If-Match': HeaderParameterSpec(ifMatch, 'simple', false, null),
      },
      <String, HeaderParameterSpec>{},
    );
    final payload = body.toJson();
    final response = await _client.put(ApiPaths.backendPath('/ai/upstream_suppliers/${serializePathParameter(supplierId, const PathParameterSpec('supplierId', 'simple', false))}/auth_methods'), body: payload, headers: requestHeaders, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamSuppliersAuthMethodsUpdateResult.fromJson(map);
    })();
  }

  /// List upstream supplier endpoints
  Future<UpstreamSuppliersEndpointsListResult?> upstreamSuppliersEndpointsList(String supplierId) async {
    final response = await _client.get(ApiPaths.backendPath('/ai/upstream_suppliers/${serializePathParameter(supplierId, const PathParameterSpec('supplierId', 'simple', false))}/endpoints'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamSuppliersEndpointsListResult.fromJson(map);
    })();
  }

  /// Update upstream supplier endpoints
  Future<UpstreamSuppliersEndpointsUpdateResult?> upstreamSuppliersEndpointsUpdate(String supplierId, ReplaceUpstreamSupplierEndpointsRequest body, String ifMatch) async {
    final requestHeaders = buildRequestHeaders(
      <String, HeaderParameterSpec>{
        'If-Match': HeaderParameterSpec(ifMatch, 'simple', false, null),
      },
      <String, HeaderParameterSpec>{},
    );
    final payload = body.toJson();
    final response = await _client.put(ApiPaths.backendPath('/ai/upstream_suppliers/${serializePathParameter(supplierId, const PathParameterSpec('supplierId', 'simple', false))}/endpoints'), body: payload, headers: requestHeaders, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamSuppliersEndpointsUpdateResult.fromJson(map);
    })();
  }

  /// Get upstream supplier recharge
  Future<UpstreamSuppliersRechargeRetrieveResult?> upstreamSuppliersRechargeRetrieve(String supplierId) async {
    final response = await _client.get(ApiPaths.backendPath('/ai/upstream_suppliers/${serializePathParameter(supplierId, const PathParameterSpec('supplierId', 'simple', false))}/recharge'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamSuppliersRechargeRetrieveResult.fromJson(map);
    })();
  }

  /// Create upstream supplier recharge order
  Future<UpstreamSuppliersRechargeOrdersCreateResult?> upstreamSuppliersRechargeOrdersCreate(String supplierId, CreateUpstreamSupplierRechargeOrderRequest body, String idempotencyKey) async {
    final requestHeaders = buildRequestHeaders(
      <String, HeaderParameterSpec>{
        'Idempotency-Key': HeaderParameterSpec(idempotencyKey, 'simple', false, null),
      },
      <String, HeaderParameterSpec>{},
    );
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.backendPath('/ai/upstream_suppliers/${serializePathParameter(supplierId, const PathParameterSpec('supplierId', 'simple', false))}/recharge/orders'), body: payload, headers: requestHeaders, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamSuppliersRechargeOrdersCreateResult.fromJson(map);
    })();
  }

  /// Get upstream supplier recharge order
  Future<UpstreamSuppliersRechargeOrdersRetrieveResult?> upstreamSuppliersRechargeOrdersRetrieve(String supplierId, String orderId) async {
    final response = await _client.get(ApiPaths.backendPath('/ai/upstream_suppliers/${serializePathParameter(supplierId, const PathParameterSpec('supplierId', 'simple', false))}/recharge/orders/${serializePathParameter(orderId, const PathParameterSpec('orderId', 'simple', false))}'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamSuppliersRechargeOrdersRetrieveResult.fromJson(map);
    })();
  }

  /// List upstream supplier resources
  Future<UpstreamSuppliersResourcesListResult?> upstreamSuppliersResourcesList(String supplierId) async {
    final response = await _client.get(ApiPaths.backendPath('/ai/upstream_suppliers/${serializePathParameter(supplierId, const PathParameterSpec('supplierId', 'simple', false))}/resources'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamSuppliersResourcesListResult.fromJson(map);
    })();
  }

  /// Update upstream supplier resources
  Future<UpstreamSuppliersResourcesUpdateResult?> upstreamSuppliersResourcesUpdate(String supplierId, ReplaceUpstreamSupplierResourcesRequest body, String ifMatch) async {
    final requestHeaders = buildRequestHeaders(
      <String, HeaderParameterSpec>{
        'If-Match': HeaderParameterSpec(ifMatch, 'simple', false, null),
      },
      <String, HeaderParameterSpec>{},
    );
    final payload = body.toJson();
    final response = await _client.put(ApiPaths.backendPath('/ai/upstream_suppliers/${serializePathParameter(supplierId, const PathParameterSpec('supplierId', 'simple', false))}/resources'), body: payload, headers: requestHeaders, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : UpstreamSuppliersResourcesUpdateResult.fromJson(map);
    })();
  }
}

class PathParameterSpec {
  final String name;
  final String style;
  final bool explode;

  const PathParameterSpec(this.name, this.style, this.explode);
}

String serializePathParameter(dynamic value, PathParameterSpec spec) {
  if (value == null) return '';
  final style = spec.style.trim().isEmpty ? 'simple' : spec.style;
  if (value is Iterable) {
    return serializePathArray(spec.name, value, style, spec.explode);
  }
  if (value is Map) {
    return serializePathObject(spec.name, value, style, spec.explode);
  }
  return pathPrimitivePrefix(spec.name, style) + Uri.encodeComponent(value.toString());
}

String serializePathArray(String name, Iterable values, String style, bool explode) {
  final serialized = values.where((item) => item != null).map((item) => Uri.encodeComponent(item.toString())).toList();
  if (serialized.isEmpty) return pathPrefix(name, style);
  if (style == 'matrix') {
    if (explode) {
      return serialized.map((item) => ';$name=$item').join();
    }
    return ';$name=${serialized.join(',')}';
  }
  final separator = explode ? '.' : ',';
  return pathPrefix(name, style) + serialized.join(separator);
}

String serializePathObject(String name, Map values, String style, bool explode) {
  final entries = <String>[];
  final exploded = <String>[];
  values.forEach((key, value) {
    if (value == null) return;
    final escapedKey = Uri.encodeComponent(key.toString());
    final escapedValue = Uri.encodeComponent(value.toString());
    if (explode) {
      if (style == 'matrix') {
        exploded.add(';$escapedKey=$escapedValue');
      } else {
        exploded.add('$escapedKey=$escapedValue');
      }
    } else {
      entries.add(escapedKey);
      entries.add(escapedValue);
    }
  });
  if (style == 'matrix') {
    if (explode) return exploded.join();
    return ';$name=${entries.join(',')}';
  }
  if (explode) {
    final separator = style == 'label' ? '.' : ',';
    return pathPrefix(name, style) + exploded.join(separator);
  }
  return pathPrefix(name, style) + entries.join(',');
}

String pathPrefix(String name, String style) {
  if (style == 'label') return '.';
  if (style == 'matrix') return ';$name';
  return '';
}

String pathPrimitivePrefix(String name, String style) {
  return style == 'matrix' ? ';$name=' : pathPrefix(name, style);
}
class QueryParameterSpec {
  final String name;
  final dynamic value;
  final String style;
  final bool explode;
  final bool allowReserved;
  final String? contentType;

  const QueryParameterSpec(
    this.name,
    this.value,
    this.style,
    this.explode,
    this.allowReserved,
    this.contentType,
  );
}

String buildQueryString(List<QueryParameterSpec> parameters) {
  final pairs = <String>[];
  for (final parameter in parameters) {
    appendSerializedParameter(pairs, parameter);
  }
  return pairs.join('&');
}

void appendSerializedParameter(List<String> pairs, QueryParameterSpec parameter) {
  final value = parameter.value;
  if (value == null) return;

  final contentType = parameter.contentType;
  if (contentType != null && contentType.trim().isNotEmpty) {
    pairs.add('${urlEncode(parameter.name)}=${encodeQueryValue(jsonEncode(value), parameter.allowReserved)}');
    return;
  }

  final style = parameter.style.trim().isEmpty ? 'form' : parameter.style;
  if (style == 'deepObject' && value is Map) {
    appendDeepObjectParameter(pairs, parameter.name, value, parameter.allowReserved);
    return;
  }
  if (value is Iterable) {
    appendArrayParameter(pairs, parameter.name, value, style, parameter.explode, parameter.allowReserved);
    return;
  }
  if (value is Map) {
    appendObjectParameter(pairs, parameter.name, value, style, parameter.explode, parameter.allowReserved);
    return;
  }
  pairs.add('${urlEncode(parameter.name)}=${encodeQueryValue(value.toString(), parameter.allowReserved)}');
}

void appendArrayParameter(
  List<String> pairs,
  String name,
  Iterable values,
  String style,
  bool explode,
  bool allowReserved,
) {
  final serialized = values.where((item) => item != null).map((item) => item.toString()).toList();
  if (serialized.isEmpty) return;
  if (style == 'form' && explode) {
    for (final item in serialized) {
      pairs.add('${urlEncode(name)}=${encodeQueryValue(item, allowReserved)}');
    }
    return;
  }
  pairs.add('${urlEncode(name)}=${encodeQueryValue(serialized.join(','), allowReserved)}');
}

void appendObjectParameter(
  List<String> pairs,
  String name,
  Map values,
  String style,
  bool explode,
  bool allowReserved,
) {
  final serialized = <String>[];
  values.forEach((key, value) {
    if (value == null) return;
    if (style == 'form' && explode) {
      pairs.add('${urlEncode(key.toString())}=${encodeQueryValue(value.toString(), allowReserved)}');
      return;
    }
    serialized.add(key.toString());
    serialized.add(value.toString());
  });
  if (serialized.isNotEmpty) {
    pairs.add('${urlEncode(name)}=${encodeQueryValue(serialized.join(','), allowReserved)}');
  }
}

void appendDeepObjectParameter(List<String> pairs, String name, Map values, bool allowReserved) {
  values.forEach((key, value) {
    if (value != null) {
      pairs.add('${urlEncode('$name[$key]')}=${encodeQueryValue(value.toString(), allowReserved)}');
    }
  });
}

String encodeQueryValue(String value, bool allowReserved) {
  var encoded = urlEncode(value);
  if (!allowReserved) return encoded;
  const replacements = <String, String>{
    '%3A': ':',
    '%2F': '/',
    '%3F': '?',
    '%23': '#',
    '%5B': '[',
    '%5D': ']',
    '%40': '@',
    '%21': '!',
    '%24': r'$',
    '%26': '&',
    '%27': "'",
    '%28': '(',
    '%29': ')',
    '%2A': '*',
    '%2B': '+',
    '%2C': ',',
    '%3B': ';',
    '%3D': '=',
  };
  replacements.forEach((escaped, reserved) {
    encoded = encoded.replaceAll(escaped, reserved);
  });
  return encoded;
}

String urlEncode(String value) => Uri.encodeQueryComponent(value);
class HeaderParameterSpec {
  final dynamic value;
  final String style;
  final bool explode;
  final String? contentType;

  HeaderParameterSpec(this.value, this.style, this.explode, this.contentType);
}

Map<String, String>? buildRequestHeaders(
  Map<String, HeaderParameterSpec> headers, [
  Map<String, HeaderParameterSpec> cookies = const {},
]) {
  final requestHeaders = <String, String>{};

  headers.forEach((name, parameter) {
    final serialized = serializeParameterValue(parameter);
    if (serialized != null) {
      requestHeaders[name] = serialized;
    }
  });

  final cookieHeader = buildCookieHeader(cookies);
  if (cookieHeader != null && cookieHeader.isNotEmpty) {
    requestHeaders['Cookie'] = requestHeaders.containsKey('Cookie')
        ? '${requestHeaders['Cookie']}; $cookieHeader'
        : cookieHeader;
  }

  return requestHeaders.isEmpty ? null : requestHeaders;
}

String? buildCookieHeader(Map<String, HeaderParameterSpec> cookies) {
  final pairs = <String>[];
  cookies.forEach((name, parameter) {
    final serialized = serializeParameterValue(parameter);
    if (serialized != null) {
      pairs.add('${Uri.encodeComponent(name)}=${Uri.encodeComponent(serialized)}');
    }
  });
  return pairs.isEmpty ? null : pairs.join('; ');
}

String? serializeParameterValue(HeaderParameterSpec? parameter) {
  final value = parameter?.value;
  if (value == null) return null;
  if (parameter!.contentType != null && parameter.contentType!.trim().isNotEmpty) {
    return jsonEncode(value);
  }
  if (value is DateTime) return value.toIso8601String();
  if (value is Iterable) {
    return value
        .where((item) => item != null)
        .map((item) => item.toString())
        .whereType<String>()
        .join(',');
  }
  if (value is Map) {
    final serialized = <String>[];
    value.forEach((key, item) {
      if (item == null) return;
      if (parameter.explode) {
        serialized.add('$key=$item');
      } else {
        serialized.add(key.toString());
        serialized.add(item.toString());
      }
    });
    return serialized.join(',');
  }
  return value.toString();
}
