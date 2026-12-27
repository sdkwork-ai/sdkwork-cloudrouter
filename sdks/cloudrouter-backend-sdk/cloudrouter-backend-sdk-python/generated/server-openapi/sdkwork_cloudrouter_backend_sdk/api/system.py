from typing import Any, Dict, List, Optional
from ..http_client import HttpClient
from ..models import AdminAppSettingsUpdateRequest, AdminAuthSettingsUpdateRequest, AdminFirewallRuleCreateRequest, AdminIpLimitCreateRequest, AdminModelLimitCreateRequest, AdminRegistryRegisterRequest, AdminRegistryRenewRequest, AdminRuntimeRegionSettingsUpdateRequest, AdminServiceNodeCreateRequest, AdminServiceNodeStatusUpdateRequest, AdminServiceNodeUpdateRequest, AdminSiteSettingsUpdateRequest, AdminTokenLimitCreateRequest, AnalyticsAdminOverviewRetrieveResult, AppSettingsRetrieveResult, AppSettingsUpdateResult, AuthSettingsRetrieveResult, AuthSettingsUpdateResult, CacheInstancesRefreshResult, CacheNamespacesKeysListResult, CacheNamespacesRefreshResult, CacheOverviewRetrieveResult, CacheRefreshResult, ChainPolicyInput, ChainsPolicyApiKeyRetrieveResult, ChainsPolicyRetrieveResult, ChainsPolicyUpdateResult, DashboardAdminOverviewRetrieveResult, FirewallsRulesCreateResult, FirewallsRulesListResult, InstallationStatusRetrieveResult, MonitorAlertsListResult, MonitorNodesListResult, MonitorPerformanceListResult, RateLimitsApiKeysCreateResult, RateLimitsApiKeysListResult, RateLimitsIpCreateResult, RateLimitsIpListResult, RateLimitsModelsCreateResult, RateLimitsModelsListResult, RecordsListResult, RecordsSummaryRetrieveResult, RuntimeRegionSettingsRetrieveResult, RuntimeRegionSettingsUpdateResult, ServiceNodesCreateResult, ServiceNodesListResult, ServiceNodesStatusUpdateResult, ServiceNodesUpdateResult, ServiceRegistryDiscoverRetrieveResult, ServiceRegistryInstancesCreateResult, ServiceRegistryInstancesRenewUpdateResult, ServiceRegistryListResult, ServiceRegistryServicesRetrieveResult, SiteSettingsRetrieveResult, SiteSettingsUpdateResult

def _append_query_string(path: str, raw_query_string: str) -> str:
    query = raw_query_string.lstrip('?')
    if not query:
        return path
    separator = '&' if '?' in path else '?'
    return f"{path}{separator}{query}"

def serialize_path_parameter(value: Any, spec: Dict[str, Any]) -> str:
    if value is None:
        return ''

    style = str(spec.get('style') or 'simple')
    name = str(spec.get('name') or '')
    explode = bool(spec.get('explode'))
    if isinstance(value, (list, tuple)):
        return serialize_path_array(name, value, style, explode)
    if isinstance(value, dict):
        return serialize_path_object(name, value, style, explode)
    return path_prefix(name, style) + encode_path_value(serialize_path_primitive(value))


def serialize_path_array(name: str, values: Any, style: str, explode: bool) -> str:
    serialized = [encode_path_value(serialize_path_primitive(item)) for item in values if item is not None]
    if not serialized:
        return path_prefix(name, style)
    if style == 'matrix':
        return ''.join(f";{name}={item}" for item in serialized) if explode else f";{name}={','.join(serialized)}"
    return path_prefix(name, style) + ('.' if explode else ',').join(serialized)


def serialize_path_object(name: str, value: Dict[str, Any], style: str, explode: bool) -> str:
    entries = [(key, entry_value) for key, entry_value in value.items() if entry_value is not None]
    if not entries:
        return path_prefix(name, style)
    if style == 'matrix':
        if explode:
            return ''.join(f";{encode_path_value(str(key))}={encode_path_value(serialize_path_primitive(entry_value))}" for key, entry_value in entries)
        serialized = ','.join(item for key, entry_value in entries for item in (encode_path_value(str(key)), encode_path_value(serialize_path_primitive(entry_value))))
        return f";{name}={serialized}"
    if explode:
        separator = '.' if style == 'label' else ','
        serialized = separator.join(f"{encode_path_value(str(key))}={encode_path_value(serialize_path_primitive(entry_value))}" for key, entry_value in entries)
    else:
        serialized = ','.join(item for key, entry_value in entries for item in (encode_path_value(str(key)), encode_path_value(serialize_path_primitive(entry_value))))
    return path_prefix(name, style) + serialized


def path_prefix(name: str, style: str) -> str:
    if style == 'label':
        return '.'
    if style == 'matrix':
        return f";{name}"
    return ''


def encode_path_value(value: str) -> str:
    from urllib.parse import quote

    return quote(value, safe='')


def serialize_path_primitive(value: Any) -> str:
    if isinstance(value, dict):
        import json

        return json.dumps(value, separators=(',', ':'))
    return str(value)


def build_query_string(parameters: List[Dict[str, Any]]) -> str:
    pairs: List[str] = []
    for parameter in parameters:
        append_serialized_parameter(pairs, parameter)
    return '&'.join(pairs)


def append_serialized_parameter(pairs: List[str], parameter: Dict[str, Any]) -> None:
    value = parameter.get('value')
    if value is None:
        return

    name = str(parameter.get('name') or '')
    allow_reserved = bool(parameter.get('allow_reserved'))
    content_type = parameter.get('content_type')
    if content_type:
        import json

        pairs.append(f"{encode_query_component(name)}={encode_query_value(json.dumps(value, separators=(',', ':')), allow_reserved)}")
        return

    style = str(parameter.get('style') or 'form')
    explode = bool(parameter.get('explode'))
    if style == 'deepObject':
        append_deep_object_parameter(pairs, name, value, allow_reserved)
        return
    if isinstance(value, (list, tuple)):
        append_array_parameter(pairs, name, value, style, explode, allow_reserved)
        return
    if isinstance(value, dict):
        append_object_parameter(pairs, name, value, style, explode, allow_reserved)
        return

    pairs.append(f"{encode_query_component(name)}={encode_query_value(serialize_primitive(value), allow_reserved)}")


def append_array_parameter(
    pairs: List[str],
    name: str,
    value: Any,
    style: str,
    explode: bool,
    allow_reserved: bool,
) -> None:
    values = [serialize_primitive(item) for item in value if item is not None]
    if not values:
        return

    if style == 'form' and explode:
        for item in values:
            pairs.append(f"{encode_query_component(name)}={encode_query_value(item, allow_reserved)}")
        return

    pairs.append(f"{encode_query_component(name)}={encode_query_value(','.join(values), allow_reserved)}")


def append_object_parameter(
    pairs: List[str],
    name: str,
    value: Dict[str, Any],
    style: str,
    explode: bool,
    allow_reserved: bool,
) -> None:
    entries = [(key, entry_value) for key, entry_value in value.items() if entry_value is not None]
    if not entries:
        return

    if style == 'form' and explode:
        for key, entry_value in entries:
            pairs.append(f"{encode_query_component(str(key))}={encode_query_value(serialize_primitive(entry_value), allow_reserved)}")
        return

    serialized = ','.join(
        item
        for key, entry_value in entries
        for item in (str(key), serialize_primitive(entry_value))
    )
    pairs.append(f"{encode_query_component(name)}={encode_query_value(serialized, allow_reserved)}")


def append_deep_object_parameter(pairs: List[str], name: str, value: Any, allow_reserved: bool) -> None:
    if not isinstance(value, dict):
        pairs.append(f"{encode_query_component(name)}={encode_query_value(serialize_primitive(value), allow_reserved)}")
        return

    for key, entry_value in value.items():
        if entry_value is None:
            continue
        pairs.append(f"{encode_query_component(f'{name}[{key}]')}={encode_query_value(serialize_primitive(entry_value), allow_reserved)}")


def serialize_primitive(value: Any) -> str:
    if isinstance(value, dict):
        import json

        return json.dumps(value, separators=(',', ':'))
    return str(value)


def encode_query_component(value: str) -> str:
    from urllib.parse import quote

    return quote(value, safe='')


def encode_query_value(value: str, allow_reserved: bool) -> str:
    from urllib.parse import quote

    return quote(value, safe=':/?#[]@!$&\'()*+,;=' if allow_reserved else '')



class SystemApi:
    """system system API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.analytics = SystemAnalyticsApi(client)
        self.app = SystemAppApi(client)
        self.auth = SystemAuthApi(client)
        self.cache = SystemCacheApi(client)
        self.chains = SystemChainsApi(client)
        self.dashboard = SystemDashboardApi(client)
        self.firewalls = SystemFirewallsApi(client)
        self.installation = SystemInstallationApi(client)
        self.monitor = SystemMonitorApi(client)
        self.rate_limits = SystemRateLimitsApi(client)
        self.records = SystemRecordsApi(client)
        self.runtime_region = SystemRuntimeRegionApi(client)
        self.service_nodes = SystemServiceNodesApi(client)
        self.service_registry = SystemServiceRegistryApi(client)
        self.site = SystemSiteApi(client)


class SystemAnalyticsApi:
    """system system.analytics API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.admin = SystemAnalyticsAdminApi(client)


class SystemAnalyticsAdminApi:
    """system system.analytics.admin API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.overview = SystemAnalyticsAdminOverviewApi(client)


class SystemAnalyticsAdminOverviewApi:
    """system system.analytics.admin.overview API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def retrieve(self, time_range: Optional[str] = None, start_time: Optional[str] = None, end_time: Optional[str] = None, ranking_size: Optional[int] = None) -> AnalyticsAdminOverviewRetrieveResult:
        """List overview"""
        query = build_query_string([
            {'name': 'time_range', 'value': time_range, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'start_time', 'value': start_time, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'end_time', 'value': end_time, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'ranking_size', 'value': ranking_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/system/analytics/admin/overview", query))

class SystemAppApi:
    """system system.app API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.settings = SystemAppSettingsApi(client)


class SystemAppSettingsApi:
    """system system.app.settings API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def retrieve(self, app_id: str) -> AppSettingsRetrieveResult:
        """Retrieve app settings"""
        query = build_query_string([
            {'name': 'app_id', 'value': app_id, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/system/app/settings", query))

    def update(self, body: AdminAppSettingsUpdateRequest, app_id: str) -> AppSettingsUpdateResult:
        """Update app settings"""
        query = build_query_string([
            {'name': 'app_id', 'value': app_id, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.patch(_append_query_string(f"/backend/v3/api/system/app/settings", query), json=body)

class SystemAuthApi:
    """system system.auth API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.settings = SystemAuthSettingsApi(client)


class SystemAuthSettingsApi:
    """system system.auth.settings API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def retrieve(self) -> AuthSettingsRetrieveResult:
        """List cloud router auth settings"""
        return self._client.get(f"/backend/v3/api/system/auth/settings")

    def update(self, body: AdminAuthSettingsUpdateRequest) -> AuthSettingsUpdateResult:
        """Update cloud router auth settings"""
        return self._client.patch(f"/backend/v3/api/system/auth/settings", json=body)

class SystemCacheApi:
    """system system.cache API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.instances = SystemCacheInstancesApi(client)
        self.namespaces = SystemCacheNamespacesApi(client)
        self.overview = SystemCacheOverviewApi(client)


    def refresh(self) -> CacheRefreshResult:
        """Refresh all"""
        return self._client.post(f"/backend/v3/api/system/cache/refresh")

class SystemCacheInstancesApi:
    """system system.cache.instances API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def delete(self, instance_name: str) -> None:
        """Delete instance"""
        return self._client.delete(f"/backend/v3/api/system/cache/instances/{serialize_path_parameter(instance_name, {'name': 'instanceName', 'style': 'simple', 'explode': False})}")

    def refresh(self, instance_name: str) -> CacheInstancesRefreshResult:
        """Refresh instance"""
        return self._client.post(f"/backend/v3/api/system/cache/instances/{serialize_path_parameter(instance_name, {'name': 'instanceName', 'style': 'simple', 'explode': False})}/refresh")

class SystemCacheNamespacesApi:
    """system system.cache.namespaces API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.keys = SystemCacheNamespacesKeysApi(client)


    def delete(self, namespace: str) -> None:
        """Delete namespace"""
        return self._client.delete(f"/backend/v3/api/system/cache/namespaces/{serialize_path_parameter(namespace, {'name': 'namespace', 'style': 'simple', 'explode': False})}")

    def refresh(self, namespace: str) -> CacheNamespacesRefreshResult:
        """Refresh namespace"""
        return self._client.post(f"/backend/v3/api/system/cache/namespaces/{serialize_path_parameter(namespace, {'name': 'namespace', 'style': 'simple', 'explode': False})}/refresh")

class SystemCacheNamespacesKeysApi:
    """system system.cache.namespaces.keys API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, namespace: str, page_size: Optional[int] = None, cursor: Optional[str] = None) -> CacheNamespacesKeysListResult:
        """List keys"""
        query = build_query_string([
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'cursor', 'value': cursor, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/system/cache/namespaces/{serialize_path_parameter(namespace, {'name': 'namespace', 'style': 'simple', 'explode': False})}/keys", query))

    def delete(self, namespace: str, key: str) -> None:
        """Delete key"""
        return self._client.delete(f"/backend/v3/api/system/cache/namespaces/{serialize_path_parameter(namespace, {'name': 'namespace', 'style': 'simple', 'explode': False})}/keys/{serialize_path_parameter(key, {'name': 'key', 'style': 'simple', 'explode': False})}")

class SystemCacheOverviewApi:
    """system system.cache.overview API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def retrieve(self) -> CacheOverviewRetrieveResult:
        """List overview"""
        return self._client.get(f"/backend/v3/api/system/cache/overview")

class SystemChainsApi:
    """system system.chains API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.policy = SystemChainsPolicyApi(client)


class SystemChainsPolicyApi:
    """system system.chains.policy API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.api_key = SystemChainsPolicyApiKeyApi(client)


    def retrieve(self) -> ChainsPolicyRetrieveResult:
        """List chain policy"""
        return self._client.get(f"/backend/v3/api/system/chains/policy")

    def update(self, body: ChainPolicyInput) -> ChainsPolicyUpdateResult:
        """Update chain policy"""
        return self._client.patch(f"/backend/v3/api/system/chains/policy", json=body)

class SystemChainsPolicyApiKeyApi:
    """system system.chains.policy.api_key API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def retrieve(self, api_key_id: str) -> ChainsPolicyApiKeyRetrieveResult:
        """List API key chain policy"""
        return self._client.get(f"/backend/v3/api/system/chains/policy/keys/{serialize_path_parameter(api_key_id, {'name': 'apiKeyId', 'style': 'simple', 'explode': False})}")

class SystemDashboardApi:
    """system system.dashboard API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.admin = SystemDashboardAdminApi(client)


class SystemDashboardAdminApi:
    """system system.dashboard.admin API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.overview = SystemDashboardAdminOverviewApi(client)


class SystemDashboardAdminOverviewApi:
    """system system.dashboard.admin.overview API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def retrieve(self) -> DashboardAdminOverviewRetrieveResult:
        """List dashboard data"""
        return self._client.get(f"/backend/v3/api/system/dashboard/admin/overview")

class SystemFirewallsApi:
    """system system.firewalls API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.rules = SystemFirewallsRulesApi(client)


class SystemFirewallsRulesApi:
    """system system.firewalls.rules API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, page: Optional[int] = None, page_size: Optional[int] = None, q: Optional[str] = None) -> FirewallsRulesListResult:
        """List firewalls"""
        query = build_query_string([
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/system/firewalls/rules", query))

    def create(self, body: AdminFirewallRuleCreateRequest) -> FirewallsRulesCreateResult:
        """Create firewall"""
        return self._client.post(f"/backend/v3/api/system/firewalls/rules", json=body)

    def delete(self, rule_id: str) -> None:
        """Delete firewall"""
        return self._client.delete(f"/backend/v3/api/system/firewalls/rules/{serialize_path_parameter(rule_id, {'name': 'ruleId', 'style': 'simple', 'explode': False})}")

class SystemInstallationApi:
    """system system.installation API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.status = SystemInstallationStatusApi(client)


class SystemInstallationStatusApi:
    """system system.installation.status API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def retrieve(self) -> InstallationStatusRetrieveResult:
        """List installation status"""
        return self._client.get(f"/backend/v3/api/system/installation/status")

class SystemMonitorApi:
    """system system.monitor API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.alerts = SystemMonitorAlertsApi(client)
        self.nodes = SystemMonitorNodesApi(client)
        self.performance = SystemMonitorPerformanceApi(client)


class SystemMonitorAlertsApi:
    """system system.monitor.alerts API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, page: Optional[int] = None, page_size: Optional[int] = None, q: Optional[str] = None) -> MonitorAlertsListResult:
        """List alerts"""
        query = build_query_string([
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/system/monitor/alerts", query))

class SystemMonitorNodesApi:
    """system system.monitor.nodes API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, page: Optional[int] = None, page_size: Optional[int] = None, q: Optional[str] = None) -> MonitorNodesListResult:
        """List nodes"""
        query = build_query_string([
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/system/monitor/nodes", query))

class SystemMonitorPerformanceApi:
    """system system.monitor.performance API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, page: Optional[int] = None, page_size: Optional[int] = None, q: Optional[str] = None) -> MonitorPerformanceListResult:
        """List performance data"""
        query = build_query_string([
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/system/monitor/performance", query))

class SystemRateLimitsApi:
    """system system.rate_limits API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.api_keys = SystemRateLimitsApiKeysApi(client)
        self.ip = SystemRateLimitsIpApi(client)
        self.models = SystemRateLimitsModelsApi(client)


class SystemRateLimitsApiKeysApi:
    """system system.rate_limits.api_keys API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, page: Optional[int] = None, page_size: Optional[int] = None, q: Optional[str] = None) -> RateLimitsApiKeysListResult:
        """List token limits"""
        query = build_query_string([
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/system/rate_limits/api_keys", query))

    def create(self, body: AdminTokenLimitCreateRequest) -> RateLimitsApiKeysCreateResult:
        """Create token limit"""
        return self._client.post(f"/backend/v3/api/system/rate_limits/api_keys", json=body)

class SystemRateLimitsIpApi:
    """system system.rate_limits.ip API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, page: Optional[int] = None, page_size: Optional[int] = None, q: Optional[str] = None) -> RateLimitsIpListResult:
        """List IP limits"""
        query = build_query_string([
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/system/rate_limits/ip", query))

    def create(self, body: AdminIpLimitCreateRequest) -> RateLimitsIpCreateResult:
        """Create IP limit"""
        return self._client.post(f"/backend/v3/api/system/rate_limits/ip", json=body)

class SystemRateLimitsModelsApi:
    """system system.rate_limits.models API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, page: Optional[int] = None, page_size: Optional[int] = None, q: Optional[str] = None) -> RateLimitsModelsListResult:
        """List model limits"""
        query = build_query_string([
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/system/rate_limits/models", query))

    def create(self, body: AdminModelLimitCreateRequest) -> RateLimitsModelsCreateResult:
        """Create model limit"""
        return self._client.post(f"/backend/v3/api/system/rate_limits/models", json=body)

class SystemRecordsApi:
    """system system.records API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.summary = SystemRecordsSummaryApi(client)


    def list(self, cursor: Optional[str] = None, page_size: Optional[int] = None, user: Optional[str] = None, token: Optional[str] = None, model: Optional[str] = None, seat_id: Optional[str] = None, enterprise_order_id: Optional[str] = None, membership_seat_assignment_id: Optional[str] = None) -> RecordsListResult:
        """List logs"""
        query = build_query_string([
            {'name': 'cursor', 'value': cursor, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'user', 'value': user, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'token', 'value': token, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'model', 'value': model, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'seat_id', 'value': seat_id, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'enterprise_order_id', 'value': enterprise_order_id, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'membership_seat_assignment_id', 'value': membership_seat_assignment_id, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/system/records", query))

class SystemRecordsSummaryApi:
    """system system.records.summary API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def retrieve(self, user: Optional[str] = None, seat_id: Optional[str] = None, enterprise_order_id: Optional[str] = None, membership_seat_assignment_id: Optional[str] = None) -> RecordsSummaryRetrieveResult:
        """List seat summary"""
        query = build_query_string([
            {'name': 'user', 'value': user, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'seat_id', 'value': seat_id, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'enterprise_order_id', 'value': enterprise_order_id, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'membership_seat_assignment_id', 'value': membership_seat_assignment_id, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/system/records/summary", query))

class SystemRuntimeRegionApi:
    """system system.runtime_region API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.settings = SystemRuntimeRegionSettingsApi(client)


class SystemRuntimeRegionSettingsApi:
    """system system.runtime_region.settings API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def retrieve(self) -> RuntimeRegionSettingsRetrieveResult:
        """List settings"""
        return self._client.get(f"/backend/v3/api/system/runtime_region/settings")

    def update(self, body: AdminRuntimeRegionSettingsUpdateRequest) -> RuntimeRegionSettingsUpdateResult:
        """Update settings"""
        return self._client.patch(f"/backend/v3/api/system/runtime_region/settings", json=body)

class SystemServiceNodesApi:
    """system system.service_nodes API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.status = SystemServiceNodesStatusApi(client)


    def list(self, q: Optional[str] = None, status: Optional[str] = None, page: Optional[int] = None, page_size: Optional[int] = None) -> ServiceNodesListResult:
        """List nodes"""
        query = build_query_string([
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'status', 'value': status, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/system/service_nodes", query))

    def create(self, body: AdminServiceNodeCreateRequest) -> ServiceNodesCreateResult:
        """Create node"""
        return self._client.post(f"/backend/v3/api/system/service_nodes", json=body)

    def delete(self, node_id: str) -> None:
        """Delete node"""
        return self._client.delete(f"/backend/v3/api/system/service_nodes/{serialize_path_parameter(node_id, {'name': 'nodeId', 'style': 'simple', 'explode': False})}")

    def update(self, node_id: str, body: AdminServiceNodeUpdateRequest) -> ServiceNodesUpdateResult:
        """Update node"""
        return self._client.put(f"/backend/v3/api/system/service_nodes/{serialize_path_parameter(node_id, {'name': 'nodeId', 'style': 'simple', 'explode': False})}", json=body)

class SystemServiceNodesStatusApi:
    """system system.service_nodes.status API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def update(self, node_id: str, body: AdminServiceNodeStatusUpdateRequest) -> ServiceNodesStatusUpdateResult:
        """Update node status"""
        return self._client.put(f"/backend/v3/api/system/service_nodes/{serialize_path_parameter(node_id, {'name': 'nodeId', 'style': 'simple', 'explode': False})}/status", json=body)

class SystemServiceRegistryApi:
    """system system.service_registry API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.instances = SystemServiceRegistryInstancesApi(client)
        self.services = SystemServiceRegistryServicesApi(client)
        self.discover = SystemServiceRegistryDiscoverApi(client)


    def list(self, service: Optional[str] = None, q: Optional[str] = None, page: Optional[int] = None, page_size: Optional[int] = None) -> ServiceRegistryListResult:
        """List instances"""
        query = build_query_string([
            {'name': 'service', 'value': service, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/system/service_registry/instances", query))

class SystemServiceRegistryInstancesApi:
    """system system.service_registry.instances API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.renew = SystemServiceRegistryInstancesRenewApi(client)


    def create(self, body: AdminRegistryRegisterRequest) -> ServiceRegistryInstancesCreateResult:
        """Register instance"""
        return self._client.post(f"/backend/v3/api/system/service_registry/instances", json=body)

    def delete(self, service_name: str, instance_id: str) -> None:
        """Deregister instance"""
        return self._client.delete(f"/backend/v3/api/system/service_registry/instances/{serialize_path_parameter(service_name, {'name': 'serviceName', 'style': 'simple', 'explode': False})}/{serialize_path_parameter(instance_id, {'name': 'instanceId', 'style': 'simple', 'explode': False})}")

class SystemServiceRegistryInstancesRenewApi:
    """system system.service_registry.instances.renew API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def update(self, service_name: str, instance_id: str, body: AdminRegistryRenewRequest) -> ServiceRegistryInstancesRenewUpdateResult:
        """Renew instance"""
        return self._client.put(f"/backend/v3/api/system/service_registry/instances/{serialize_path_parameter(service_name, {'name': 'serviceName', 'style': 'simple', 'explode': False})}/{serialize_path_parameter(instance_id, {'name': 'instanceId', 'style': 'simple', 'explode': False})}/renew", json=body)

class SystemServiceRegistryServicesApi:
    """system system.service_registry.services API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def retrieve(self) -> ServiceRegistryServicesRetrieveResult:
        """List services"""
        return self._client.get(f"/backend/v3/api/system/service_registry/services")

class SystemServiceRegistryDiscoverApi:
    """system system.service_registry.discover API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def retrieve(self, service_name: str) -> ServiceRegistryDiscoverRetrieveResult:
        """Discover service"""
        return self._client.get(f"/backend/v3/api/system/service_registry/services/{serialize_path_parameter(service_name, {'name': 'serviceName', 'style': 'simple', 'explode': False})}/discover")

class SystemSiteApi:
    """system system.site API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.settings = SystemSiteSettingsApi(client)


class SystemSiteSettingsApi:
    """system system.site.settings API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def retrieve(self) -> SiteSettingsRetrieveResult:
        """List settings"""
        return self._client.get(f"/backend/v3/api/system/site/settings")

    def update(self, body: AdminSiteSettingsUpdateRequest) -> SiteSettingsUpdateResult:
        """Update settings"""
        return self._client.patch(f"/backend/v3/api/system/site/settings", json=body)
