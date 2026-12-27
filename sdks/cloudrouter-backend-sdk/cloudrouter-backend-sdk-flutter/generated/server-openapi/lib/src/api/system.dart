import 'dart:convert';
import '../http/client.dart';
import '../models.dart';

import 'paths.dart';
import 'response_helpers.dart';


class SystemApi {
  final HttpClient _client;

  SystemApi(this._client);

  /// List overview
  Future<AnalyticsAdminOverviewRetrieveResult?> analyticsAdminOverviewRetrieve([String? timeRange, String? startTime, String? endTime, int? rankingSize]) async {
    final query = buildQueryString([
      QueryParameterSpec('time_range', timeRange, 'form', true, false, null),
      QueryParameterSpec('start_time', startTime, 'form', true, false, null),
      QueryParameterSpec('end_time', endTime, 'form', true, false, null),
      QueryParameterSpec('ranking_size', rankingSize, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/system/analytics/admin/overview'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : AnalyticsAdminOverviewRetrieveResult.fromJson(map);
    })();
  }

  /// Retrieve app settings
  Future<AppSettingsRetrieveResult?> appSettingsRetrieve(String appId) async {
    final query = buildQueryString([
      QueryParameterSpec('app_id', appId, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/system/app/settings'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : AppSettingsRetrieveResult.fromJson(map);
    })();
  }

  /// Update app settings
  Future<AppSettingsUpdateResult?> appSettingsUpdate(AdminAppSettingsUpdateRequest body, String appId) async {
    final query = buildQueryString([
      QueryParameterSpec('app_id', appId, 'form', true, false, null)
    ]);
    final payload = body.toJson();
    final response = await _client.patch(ApiPaths.appendQueryString(ApiPaths.backendPath('/system/app/settings'), query), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : AppSettingsUpdateResult.fromJson(map);
    })();
  }

  /// List cloud router auth settings
  Future<AuthSettingsRetrieveResult?> authSettingsRetrieve() async {
    final response = await _client.get(ApiPaths.backendPath('/system/auth/settings'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : AuthSettingsRetrieveResult.fromJson(map);
    })();
  }

  /// Update cloud router auth settings
  Future<AuthSettingsUpdateResult?> authSettingsUpdate(AdminAuthSettingsUpdateRequest body) async {
    final payload = body.toJson();
    final response = await _client.patch(ApiPaths.backendPath('/system/auth/settings'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : AuthSettingsUpdateResult.fromJson(map);
    })();
  }

  /// Delete instance
  Future<void> cacheInstancesDelete(String instanceName) async {
    await _client.delete(ApiPaths.backendPath('/system/cache/instances/${serializePathParameter(instanceName, const PathParameterSpec('instanceName', 'simple', false))}'));
  }

  /// Refresh instance
  Future<CacheInstancesRefreshResult?> cacheInstancesRefresh(String instanceName) async {
    final response = await _client.post(ApiPaths.backendPath('/system/cache/instances/${serializePathParameter(instanceName, const PathParameterSpec('instanceName', 'simple', false))}/refresh'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : CacheInstancesRefreshResult.fromJson(map);
    })();
  }

  /// Delete namespace
  Future<void> cacheNamespacesDelete(String namespace) async {
    await _client.delete(ApiPaths.backendPath('/system/cache/namespaces/${serializePathParameter(namespace, const PathParameterSpec('namespace', 'simple', false))}'));
  }

  /// List keys
  Future<CacheNamespacesKeysListResult?> cacheNamespacesKeysList(String namespace, [int? pageSize, String? cursor]) async {
    final query = buildQueryString([
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null),
      QueryParameterSpec('cursor', cursor, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/system/cache/namespaces/${serializePathParameter(namespace, const PathParameterSpec('namespace', 'simple', false))}/keys'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : CacheNamespacesKeysListResult.fromJson(map);
    })();
  }

  /// Delete key
  Future<void> cacheNamespacesKeysDelete(String namespace, String key) async {
    await _client.delete(ApiPaths.backendPath('/system/cache/namespaces/${serializePathParameter(namespace, const PathParameterSpec('namespace', 'simple', false))}/keys/${serializePathParameter(key, const PathParameterSpec('key', 'simple', false))}'));
  }

  /// Refresh namespace
  Future<CacheNamespacesRefreshResult?> cacheNamespacesRefresh(String namespace) async {
    final response = await _client.post(ApiPaths.backendPath('/system/cache/namespaces/${serializePathParameter(namespace, const PathParameterSpec('namespace', 'simple', false))}/refresh'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : CacheNamespacesRefreshResult.fromJson(map);
    })();
  }

  /// List overview
  Future<CacheOverviewRetrieveResult?> cacheOverviewRetrieve() async {
    final response = await _client.get(ApiPaths.backendPath('/system/cache/overview'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : CacheOverviewRetrieveResult.fromJson(map);
    })();
  }

  /// Refresh all
  Future<CacheRefreshResult?> cacheRefresh() async {
    final response = await _client.post(ApiPaths.backendPath('/system/cache/refresh'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : CacheRefreshResult.fromJson(map);
    })();
  }

  /// List chain policy
  Future<ChainsPolicyRetrieveResult?> chainsPolicyRetrieve() async {
    final response = await _client.get(ApiPaths.backendPath('/system/chains/policy'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : ChainsPolicyRetrieveResult.fromJson(map);
    })();
  }

  /// Update chain policy
  Future<ChainsPolicyUpdateResult?> chainsPolicyUpdate(ChainPolicyInput body) async {
    final payload = body.toJson();
    final response = await _client.patch(ApiPaths.backendPath('/system/chains/policy'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : ChainsPolicyUpdateResult.fromJson(map);
    })();
  }

  /// List API key chain policy
  Future<ChainsPolicyApiKeyRetrieveResult?> chainsPolicyApiKeyRetrieve(String apiKeyId) async {
    final response = await _client.get(ApiPaths.backendPath('/system/chains/policy/keys/${serializePathParameter(apiKeyId, const PathParameterSpec('apiKeyId', 'simple', false))}'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : ChainsPolicyApiKeyRetrieveResult.fromJson(map);
    })();
  }

  /// List dashboard data
  Future<DashboardAdminOverviewRetrieveResult?> dashboardAdminOverviewRetrieve() async {
    final response = await _client.get(ApiPaths.backendPath('/system/dashboard/admin/overview'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : DashboardAdminOverviewRetrieveResult.fromJson(map);
    })();
  }

  /// List firewalls
  Future<FirewallsRulesListResult?> firewallsRulesList([int? page, int? pageSize, String? q]) async {
    final query = buildQueryString([
      QueryParameterSpec('page', page, 'form', true, false, null),
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null),
      QueryParameterSpec('q', q, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/system/firewalls/rules'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : FirewallsRulesListResult.fromJson(map);
    })();
  }

  /// Create firewall
  Future<FirewallsRulesCreateResult?> firewallsRulesCreate(AdminFirewallRuleCreateRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.backendPath('/system/firewalls/rules'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : FirewallsRulesCreateResult.fromJson(map);
    })();
  }

  /// Delete firewall
  Future<void> firewallsRulesDelete(String ruleId) async {
    await _client.delete(ApiPaths.backendPath('/system/firewalls/rules/${serializePathParameter(ruleId, const PathParameterSpec('ruleId', 'simple', false))}'));
  }

  /// List installation status
  Future<InstallationStatusRetrieveResult?> installationStatusRetrieve() async {
    final response = await _client.get(ApiPaths.backendPath('/system/installation/status'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : InstallationStatusRetrieveResult.fromJson(map);
    })();
  }

  /// List alerts
  Future<MonitorAlertsListResult?> monitorAlertsList([int? page, int? pageSize, String? q]) async {
    final query = buildQueryString([
      QueryParameterSpec('page', page, 'form', true, false, null),
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null),
      QueryParameterSpec('q', q, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/system/monitor/alerts'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : MonitorAlertsListResult.fromJson(map);
    })();
  }

  /// List nodes
  Future<MonitorNodesListResult?> monitorNodesList([int? page, int? pageSize, String? q]) async {
    final query = buildQueryString([
      QueryParameterSpec('page', page, 'form', true, false, null),
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null),
      QueryParameterSpec('q', q, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/system/monitor/nodes'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : MonitorNodesListResult.fromJson(map);
    })();
  }

  /// List performance data
  Future<MonitorPerformanceListResult?> monitorPerformanceList([int? page, int? pageSize, String? q]) async {
    final query = buildQueryString([
      QueryParameterSpec('page', page, 'form', true, false, null),
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null),
      QueryParameterSpec('q', q, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/system/monitor/performance'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : MonitorPerformanceListResult.fromJson(map);
    })();
  }

  /// List token limits
  Future<RateLimitsApiKeysListResult?> rateLimitsApiKeysList([int? page, int? pageSize, String? q]) async {
    final query = buildQueryString([
      QueryParameterSpec('page', page, 'form', true, false, null),
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null),
      QueryParameterSpec('q', q, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/system/rate_limits/api_keys'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : RateLimitsApiKeysListResult.fromJson(map);
    })();
  }

  /// Create token limit
  Future<RateLimitsApiKeysCreateResult?> rateLimitsApiKeysCreate(AdminTokenLimitCreateRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.backendPath('/system/rate_limits/api_keys'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : RateLimitsApiKeysCreateResult.fromJson(map);
    })();
  }

  /// List IP limits
  Future<RateLimitsIpListResult?> rateLimitsIpList([int? page, int? pageSize, String? q]) async {
    final query = buildQueryString([
      QueryParameterSpec('page', page, 'form', true, false, null),
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null),
      QueryParameterSpec('q', q, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/system/rate_limits/ip'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : RateLimitsIpListResult.fromJson(map);
    })();
  }

  /// Create IP limit
  Future<RateLimitsIpCreateResult?> rateLimitsIpCreate(AdminIpLimitCreateRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.backendPath('/system/rate_limits/ip'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : RateLimitsIpCreateResult.fromJson(map);
    })();
  }

  /// List model limits
  Future<RateLimitsModelsListResult?> rateLimitsModelsList([int? page, int? pageSize, String? q]) async {
    final query = buildQueryString([
      QueryParameterSpec('page', page, 'form', true, false, null),
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null),
      QueryParameterSpec('q', q, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/system/rate_limits/models'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : RateLimitsModelsListResult.fromJson(map);
    })();
  }

  /// Create model limit
  Future<RateLimitsModelsCreateResult?> rateLimitsModelsCreate(AdminModelLimitCreateRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.backendPath('/system/rate_limits/models'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : RateLimitsModelsCreateResult.fromJson(map);
    })();
  }

  /// List logs
  Future<RecordsListResult?> recordsList([String? cursor, int? pageSize, String? user, String? token, String? model, String? seatId, String? enterpriseOrderId, String? membershipSeatAssignmentId]) async {
    final query = buildQueryString([
      QueryParameterSpec('cursor', cursor, 'form', true, false, null),
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null),
      QueryParameterSpec('user', user, 'form', true, false, null),
      QueryParameterSpec('token', token, 'form', true, false, null),
      QueryParameterSpec('model', model, 'form', true, false, null),
      QueryParameterSpec('seat_id', seatId, 'form', true, false, null),
      QueryParameterSpec('enterprise_order_id', enterpriseOrderId, 'form', true, false, null),
      QueryParameterSpec('membership_seat_assignment_id', membershipSeatAssignmentId, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/system/records'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : RecordsListResult.fromJson(map);
    })();
  }

  /// List seat summary
  Future<RecordsSummaryRetrieveResult?> recordsSummaryRetrieve([String? user, String? seatId, String? enterpriseOrderId, String? membershipSeatAssignmentId]) async {
    final query = buildQueryString([
      QueryParameterSpec('user', user, 'form', true, false, null),
      QueryParameterSpec('seat_id', seatId, 'form', true, false, null),
      QueryParameterSpec('enterprise_order_id', enterpriseOrderId, 'form', true, false, null),
      QueryParameterSpec('membership_seat_assignment_id', membershipSeatAssignmentId, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/system/records/summary'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : RecordsSummaryRetrieveResult.fromJson(map);
    })();
  }

  /// List settings
  Future<RuntimeRegionSettingsRetrieveResult?> runtimeRegionSettingsRetrieve() async {
    final response = await _client.get(ApiPaths.backendPath('/system/runtime_region/settings'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : RuntimeRegionSettingsRetrieveResult.fromJson(map);
    })();
  }

  /// Update settings
  Future<RuntimeRegionSettingsUpdateResult?> runtimeRegionSettingsUpdate(AdminRuntimeRegionSettingsUpdateRequest body) async {
    final payload = body.toJson();
    final response = await _client.patch(ApiPaths.backendPath('/system/runtime_region/settings'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : RuntimeRegionSettingsUpdateResult.fromJson(map);
    })();
  }

  /// List nodes
  Future<ServiceNodesListResult?> serviceNodesList([String? q, String? status, int? page, int? pageSize]) async {
    final query = buildQueryString([
      QueryParameterSpec('q', q, 'form', true, false, null),
      QueryParameterSpec('status', status, 'form', true, false, null),
      QueryParameterSpec('page', page, 'form', true, false, null),
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/system/service_nodes'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : ServiceNodesListResult.fromJson(map);
    })();
  }

  /// Create node
  Future<ServiceNodesCreateResult?> serviceNodesCreate(AdminServiceNodeCreateRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.backendPath('/system/service_nodes'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : ServiceNodesCreateResult.fromJson(map);
    })();
  }

  /// Delete node
  Future<void> serviceNodesDelete(String nodeId) async {
    await _client.delete(ApiPaths.backendPath('/system/service_nodes/${serializePathParameter(nodeId, const PathParameterSpec('nodeId', 'simple', false))}'));
  }

  /// Update node
  Future<ServiceNodesUpdateResult?> serviceNodesUpdate(String nodeId, AdminServiceNodeUpdateRequest body) async {
    final payload = body.toJson();
    final response = await _client.put(ApiPaths.backendPath('/system/service_nodes/${serializePathParameter(nodeId, const PathParameterSpec('nodeId', 'simple', false))}'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : ServiceNodesUpdateResult.fromJson(map);
    })();
  }

  /// Update node status
  Future<ServiceNodesStatusUpdateResult?> serviceNodesStatusUpdate(String nodeId, AdminServiceNodeStatusUpdateRequest body) async {
    final payload = body.toJson();
    final response = await _client.put(ApiPaths.backendPath('/system/service_nodes/${serializePathParameter(nodeId, const PathParameterSpec('nodeId', 'simple', false))}/status'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : ServiceNodesStatusUpdateResult.fromJson(map);
    })();
  }

  /// List instances
  Future<ServiceRegistryListResult?> serviceRegistryList([String? service, String? q, int? page, int? pageSize]) async {
    final query = buildQueryString([
      QueryParameterSpec('service', service, 'form', true, false, null),
      QueryParameterSpec('q', q, 'form', true, false, null),
      QueryParameterSpec('page', page, 'form', true, false, null),
      QueryParameterSpec('page_size', pageSize, 'form', true, false, null)
    ]);
    final response = await _client.get(ApiPaths.appendQueryString(ApiPaths.backendPath('/system/service_registry/instances'), query));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : ServiceRegistryListResult.fromJson(map);
    })();
  }

  /// Register instance
  Future<ServiceRegistryInstancesCreateResult?> serviceRegistryInstancesCreate(AdminRegistryRegisterRequest body) async {
    final payload = body.toJson();
    final response = await _client.post(ApiPaths.backendPath('/system/service_registry/instances'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : ServiceRegistryInstancesCreateResult.fromJson(map);
    })();
  }

  /// Deregister instance
  Future<void> serviceRegistryInstancesDelete(String serviceName, String instanceId) async {
    await _client.delete(ApiPaths.backendPath('/system/service_registry/instances/${serializePathParameter(serviceName, const PathParameterSpec('serviceName', 'simple', false))}/${serializePathParameter(instanceId, const PathParameterSpec('instanceId', 'simple', false))}'));
  }

  /// Renew instance
  Future<ServiceRegistryInstancesRenewUpdateResult?> serviceRegistryInstancesRenewUpdate(String serviceName, String instanceId, AdminRegistryRenewRequest body) async {
    final payload = body.toJson();
    final response = await _client.put(ApiPaths.backendPath('/system/service_registry/instances/${serializePathParameter(serviceName, const PathParameterSpec('serviceName', 'simple', false))}/${serializePathParameter(instanceId, const PathParameterSpec('instanceId', 'simple', false))}/renew'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : ServiceRegistryInstancesRenewUpdateResult.fromJson(map);
    })();
  }

  /// List services
  Future<ServiceRegistryServicesRetrieveResult?> serviceRegistryRetrieve() async {
    final response = await _client.get(ApiPaths.backendPath('/system/service_registry/services'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : ServiceRegistryServicesRetrieveResult.fromJson(map);
    })();
  }

  /// Discover service
  Future<ServiceRegistryDiscoverRetrieveResult?> serviceRegistryDiscoverRetrieve(String serviceName) async {
    final response = await _client.get(ApiPaths.backendPath('/system/service_registry/services/${serializePathParameter(serviceName, const PathParameterSpec('serviceName', 'simple', false))}/discover'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : ServiceRegistryDiscoverRetrieveResult.fromJson(map);
    })();
  }

  /// List settings
  Future<SiteSettingsRetrieveResult?> siteSettingsRetrieve() async {
    final response = await _client.get(ApiPaths.backendPath('/system/site/settings'));
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : SiteSettingsRetrieveResult.fromJson(map);
    })();
  }

  /// Update settings
  Future<SiteSettingsUpdateResult?> siteSettingsUpdate(AdminSiteSettingsUpdateRequest body) async {
    final payload = body.toJson();
    final response = await _client.patch(ApiPaths.backendPath('/system/site/settings'), body: payload, contentType: 'application/json');
    return (() {
      final map = sdkworkResponseAsMap(response);
      return map == null ? null : SiteSettingsUpdateResult.fromJson(map);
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
