from typing import Any, Dict, List, Optional
from ..http_client import HttpClient
from ..models import AgentCategoriesListResult, AgentCategoriesUpdateResult, AgentsCreateResult, AgentsListResult, AgentsRestoreResult, AgentsRetrieveResult, AgentsStatusCreateResult, AgentsUpdateResult, AiCollectionCategoryCreateRequest, AiCollectionCategoryUpdateRequest, AiCollectionCreateRequest, AiCollectionItemsReplaceRequest, AiCollectionStatusUpdateRequest, AiCollectionUpdateRequest, CollectionCategoriesCreateResult, CollectionCategoriesDefaultsCreateResult, CollectionCategoriesListResult, CollectionCategoriesUpdateResult, CollectionsCreateResult, CollectionsItemsUpdateResult, CollectionsListResult, CollectionsReleasesListResult, CollectionsRetrieveResult, CollectionsStatusUpdateResult, CollectionsUpdateResult, CreateUpstreamAccountCredentialRequest, CreateUpstreamAccountGroupRequest, CreateUpstreamAccountRequest, CreateUpstreamSupplierRechargeOrderRequest, CreateUpstreamSupplierRequest, ExplainUpstreamAccountGroupRouteRequest, PluginCategoriesCreateResult, PluginCategoriesListResult, PluginsCreateResult, PluginsListResult, PluginsUpdateResult, ReplaceUpstreamAccountGroupMembersRequest, ReplaceUpstreamAccountGroupResourcePricesRequest, ReplaceUpstreamAccountGroupResourcesRequest, ReplaceUpstreamAccountResourcesRequest, ReplaceUpstreamSupplierAuthMethodsRequest, ReplaceUpstreamSupplierEndpointsRequest, ReplaceUpstreamSupplierResourcesRequest, SkillCapabilitiesCreateResult, SkillCapabilitiesListResult, SkillCapabilitiesUpdateResult, SkillCategoriesCreateResult, SkillCategoriesUpdateResult, SkillPackagesArtifactsCreateResult, SkillPackagesArtifactsListResult, SkillPackagesCreateResult, SkillPackagesUpdateResult, SkillsSkillCategoriesListResult, SkillsSkillPackagesListResult, UpdateUpstreamAccountGroupRequest, UpdateUpstreamAccountRequest, UpdateUpstreamSupplierRequest, UpstreamAccountGroupsCreateResult, UpstreamAccountGroupsExplainResult, UpstreamAccountGroupsListResult, UpstreamAccountGroupsMembersListResult, UpstreamAccountGroupsMembersUpdateResult, UpstreamAccountGroupsPricesListResult, UpstreamAccountGroupsPricesUpdateResult, UpstreamAccountGroupsResourcesListResult, UpstreamAccountGroupsResourcesUpdateResult, UpstreamAccountGroupsRetrieveResult, UpstreamAccountGroupsUpdateResult, UpstreamAccountsCreateResult, UpstreamAccountsCredentialsCreateResult, UpstreamAccountsCredentialsListResult, UpstreamAccountsCredentialsSecretsRetrieveResult, UpstreamAccountsListResult, UpstreamAccountsResourcesListResult, UpstreamAccountsResourcesUpdateResult, UpstreamAccountsRetrieveResult, UpstreamAccountsUpdateResult, UpstreamAccountsVerifyResult, UpstreamResourceCatalogRetrieveResult, UpstreamSuppliersAuthMethodsListResult, UpstreamSuppliersAuthMethodsUpdateResult, UpstreamSuppliersCreateResult, UpstreamSuppliersEndpointsListResult, UpstreamSuppliersEndpointsUpdateResult, UpstreamSuppliersListResult, UpstreamSuppliersRechargeOrdersCreateResult, UpstreamSuppliersRechargeOrdersRetrieveResult, UpstreamSuppliersRechargeRetrieveResult, UpstreamSuppliersResourcesListResult, UpstreamSuppliersResourcesUpdateResult, UpstreamSuppliersRetrieveResult, UpstreamSuppliersUpdateResult, VerifyUpstreamAccountRequest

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

def build_request_headers(headers: Dict[str, Dict[str, Any]], cookies: Optional[Dict[str, Dict[str, Any]]] = None) -> Optional[Dict[str, str]]:
    request_headers: Dict[str, str] = {}
    for name, parameter in headers.items():
        serialized = serialize_parameter_value(parameter)
        if serialized is not None:
            request_headers[name] = serialized

    cookie_header = build_cookie_header(cookies or {})
    if cookie_header:
        request_headers['Cookie'] = (
            f"{request_headers['Cookie']}; {cookie_header}"
            if 'Cookie' in request_headers
            else cookie_header
        )

    return request_headers or None


def build_cookie_header(cookies: Dict[str, Dict[str, Any]]) -> Optional[str]:
    from urllib.parse import quote

    pairs: List[str] = []
    for name, parameter in cookies.items():
        serialized = serialize_parameter_value(parameter)
        if serialized is not None:
            pairs.append(f"{quote(str(name), safe='')}={quote(serialized, safe='')}")
    return '; '.join(pairs) if pairs else None


def serialize_parameter_value(parameter: Optional[Dict[str, Any]]) -> Optional[str]:
    value = None if parameter is None else parameter.get('value')
    if value is None:
        return None
    if parameter and parameter.get('content_type'):
        import json

        return json.dumps(value, separators=(',', ':'))
    if isinstance(value, (list, tuple)):
        return ','.join(serialize_header_primitive(item) for item in value if item is not None)
    if isinstance(value, dict):
        return serialize_header_object(value, bool(parameter and parameter.get('explode')))
    return serialize_header_primitive(value)


def serialize_header_object(value: Dict[str, Any], explode: bool) -> str:
    entries = [(key, entry_value) for key, entry_value in value.items() if entry_value is not None]
    if explode:
        return ','.join(f"{key}={serialize_header_primitive(entry_value)}" for key, entry_value in entries)
    return ','.join(item for key, entry_value in entries for item in (str(key), serialize_header_primitive(entry_value)))


def serialize_header_primitive(value: Any) -> str:
    return str(value)


class AiApi:
    """ai ai API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.agent_categories = AiAgentCategoriesApi(client)
        self.agents = AiAgentsApi(client)
        self.collection_categories = AiCollectionCategoriesApi(client)
        self.collections = AiCollectionsApi(client)
        self.plugin_categories = AiPluginCategoriesApi(client)
        self.plugins = AiPluginsApi(client)
        self.skill_capabilities = AiSkillCapabilitiesApi(client)
        self.skills = AiSkillsApi(client)
        self.skill_categories = AiSkillCategoriesApi(client)
        self.skill_packages = AiSkillPackagesApi(client)
        self.upstream_account_groups = AiUpstreamAccountGroupsApi(client)
        self.upstream_accounts = AiUpstreamAccountsApi(client)
        self.upstream_resource_catalog = AiUpstreamResourceCatalogApi(client)
        self.upstream_suppliers = AiUpstreamSuppliersApi(client)


class AiAgentCategoriesApi:
    """ai ai.agent_categories API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self) -> AgentCategoriesListResult:
        """List agent categories"""
        return self._client.get(f"/backend/v3/api/ai/agent_categories")

    def update(self, category_code: str) -> AgentCategoriesUpdateResult:
        """Upsert agent category"""
        return self._client.put(f"/backend/v3/api/ai/agent_categories/{serialize_path_parameter(category_code, {'name': 'categoryCode', 'style': 'simple', 'explode': False})}")

class AiAgentsApi:
    """ai ai.agents API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.status = AiAgentsStatusApi(client)


    def list(self) -> AgentsListResult:
        """List managed agents"""
        return self._client.get(f"/backend/v3/api/ai/agents")

    def create(self) -> AgentsCreateResult:
        """Create managed agent"""
        return self._client.post(f"/backend/v3/api/ai/agents")

    def retrieve(self, agent_id: str) -> AgentsRetrieveResult:
        """Retrieve managed agent"""
        return self._client.get(f"/backend/v3/api/ai/agents/{serialize_path_parameter(agent_id, {'name': 'agentId', 'style': 'simple', 'explode': False})}")

    def update(self, agent_id: str) -> AgentsUpdateResult:
        """Update managed agent"""
        return self._client.patch(f"/backend/v3/api/ai/agents/{serialize_path_parameter(agent_id, {'name': 'agentId', 'style': 'simple', 'explode': False})}")

    def restore(self, agent_id: str) -> AgentsRestoreResult:
        """Restore managed agent"""
        return self._client.post(f"/backend/v3/api/ai/agents/{serialize_path_parameter(agent_id, {'name': 'agentId', 'style': 'simple', 'explode': False})}/restore")

class AiAgentsStatusApi:
    """ai ai.agents.status API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def create(self, agent_id: str) -> AgentsStatusCreateResult:
        """Update managed agent status"""
        return self._client.post(f"/backend/v3/api/ai/agents/{serialize_path_parameter(agent_id, {'name': 'agentId', 'style': 'simple', 'explode': False})}/status")

class AiCollectionCategoriesApi:
    """ai ai.collection_categories API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.defaults = AiCollectionCategoriesDefaultsApi(client)


    def list(self, collection_kind: Optional[str] = None, status: Optional[str] = None, q: Optional[str] = None, page: Optional[int] = None, page_size: Optional[int] = None) -> CollectionCategoriesListResult:
        """List collection categories"""
        query = build_query_string([
            {'name': 'collection_kind', 'value': collection_kind, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'status', 'value': status, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/ai/collection_categories", query))

    def create(self, body: AiCollectionCategoryCreateRequest) -> CollectionCategoriesCreateResult:
        """Create collection category"""
        return self._client.post(f"/backend/v3/api/ai/collection_categories", json=body)

    def delete(self, category_id: str) -> None:
        """Delete collection category"""
        return self._client.delete(f"/backend/v3/api/ai/collection_categories/{serialize_path_parameter(category_id, {'name': 'categoryId', 'style': 'simple', 'explode': False})}")

    def update(self, category_id: str, body: AiCollectionCategoryUpdateRequest) -> CollectionCategoriesUpdateResult:
        """Update collection category"""
        return self._client.patch(f"/backend/v3/api/ai/collection_categories/{serialize_path_parameter(category_id, {'name': 'categoryId', 'style': 'simple', 'explode': False})}", json=body)

class AiCollectionCategoriesDefaultsApi:
    """ai ai.collection_categories.defaults API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def create(self) -> CollectionCategoriesDefaultsCreateResult:
        """Initialize collection categories"""
        return self._client.post(f"/backend/v3/api/ai/collection_categories/defaults")

class AiCollectionsApi:
    """ai ai.collections API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.items = AiCollectionsItemsApi(client)
        self.releases = AiCollectionsReleasesApi(client)
        self.status = AiCollectionsStatusApi(client)


    def list(self, collection_kind: Optional[str] = None, category_id: Optional[str] = None, publish_status: Optional[str] = None, status: Optional[str] = None, featured: Optional[bool] = None, q: Optional[str] = None, page: Optional[int] = None, page_size: Optional[int] = None) -> CollectionsListResult:
        """List collections"""
        query = build_query_string([
            {'name': 'collection_kind', 'value': collection_kind, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'category_id', 'value': category_id, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'publish_status', 'value': publish_status, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'status', 'value': status, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'featured', 'value': featured, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/ai/collections", query))

    def create(self, body: AiCollectionCreateRequest) -> CollectionsCreateResult:
        """Create collection"""
        return self._client.post(f"/backend/v3/api/ai/collections", json=body)

    def delete(self, collection_id: str) -> None:
        """Delete collection"""
        return self._client.delete(f"/backend/v3/api/ai/collections/{serialize_path_parameter(collection_id, {'name': 'collectionId', 'style': 'simple', 'explode': False})}")

    def retrieve(self, collection_id: str) -> CollectionsRetrieveResult:
        """Get collection"""
        return self._client.get(f"/backend/v3/api/ai/collections/{serialize_path_parameter(collection_id, {'name': 'collectionId', 'style': 'simple', 'explode': False})}")

    def update(self, collection_id: str, body: AiCollectionUpdateRequest) -> CollectionsUpdateResult:
        """Update collection"""
        return self._client.patch(f"/backend/v3/api/ai/collections/{serialize_path_parameter(collection_id, {'name': 'collectionId', 'style': 'simple', 'explode': False})}", json=body)

class AiCollectionsItemsApi:
    """ai ai.collections.items API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def update(self, collection_id: str, body: AiCollectionItemsReplaceRequest) -> CollectionsItemsUpdateResult:
        """Replace collection items"""
        return self._client.put(f"/backend/v3/api/ai/collections/{serialize_path_parameter(collection_id, {'name': 'collectionId', 'style': 'simple', 'explode': False})}/items", json=body)

class AiCollectionsReleasesApi:
    """ai ai.collections.releases API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, collection_id: str, page: Optional[int] = None, page_size: Optional[int] = None) -> CollectionsReleasesListResult:
        """List collection releases"""
        query = build_query_string([
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/ai/collections/{serialize_path_parameter(collection_id, {'name': 'collectionId', 'style': 'simple', 'explode': False})}/releases", query))

class AiCollectionsStatusApi:
    """ai ai.collections.status API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def update(self, collection_id: str, body: AiCollectionStatusUpdateRequest) -> CollectionsStatusUpdateResult:
        """Update collection status"""
        return self._client.put(f"/backend/v3/api/ai/collections/{serialize_path_parameter(collection_id, {'name': 'collectionId', 'style': 'simple', 'explode': False})}/status", json=body)

class AiPluginCategoriesApi:
    """ai ai.plugin_categories API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self) -> PluginCategoriesListResult:
        """List plugin categories"""
        return self._client.get(f"/backend/v3/api/ai/plugin_categories")

    def create(self) -> PluginCategoriesCreateResult:
        """Upsert plugin category"""
        return self._client.post(f"/backend/v3/api/ai/plugin_categories")

class AiPluginsApi:
    """ai ai.plugins API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self) -> PluginsListResult:
        """List plugins"""
        return self._client.get(f"/backend/v3/api/ai/plugins")

    def create(self) -> PluginsCreateResult:
        """Create plugin"""
        return self._client.post(f"/backend/v3/api/ai/plugins")

    def delete(self, plugin_key: str) -> None:
        """Delete plugin"""
        return self._client.delete(f"/backend/v3/api/ai/plugins/{serialize_path_parameter(plugin_key, {'name': 'pluginKey', 'style': 'simple', 'explode': False})}")

    def update(self, plugin_key: str) -> PluginsUpdateResult:
        """Update plugin"""
        return self._client.put(f"/backend/v3/api/ai/plugins/{serialize_path_parameter(plugin_key, {'name': 'pluginKey', 'style': 'simple', 'explode': False})}")

class AiSkillCapabilitiesApi:
    """ai ai.skill_capabilities API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self) -> SkillCapabilitiesListResult:
        """List skill capabilities"""
        return self._client.get(f"/backend/v3/api/ai/skill_capabilities")

    def create(self) -> SkillCapabilitiesCreateResult:
        """Create skill capability"""
        return self._client.post(f"/backend/v3/api/ai/skill_capabilities")

    def update(self, capability_id: str) -> SkillCapabilitiesUpdateResult:
        """Update skill capability"""
        return self._client.patch(f"/backend/v3/api/ai/skill_capabilities/{serialize_path_parameter(capability_id, {'name': 'capabilityId', 'style': 'simple', 'explode': False})}")

class AiSkillsApi:
    """ai ai.skills API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.skill_categories = AiSkillsSkillCategoriesApi(client)
        self.skill_packages = AiSkillsSkillPackagesApi(client)


class AiSkillsSkillCategoriesApi:
    """ai ai.skills.skill_categories API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self) -> SkillsSkillCategoriesListResult:
        """List managed skill categories"""
        return self._client.get(f"/backend/v3/api/ai/skill_categories")

class AiSkillsSkillPackagesApi:
    """ai ai.skills.skill_packages API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self) -> SkillsSkillPackagesListResult:
        """List managed skill packages"""
        return self._client.get(f"/backend/v3/api/ai/skill_packages")

class AiSkillCategoriesApi:
    """ai ai.skill_categories API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def create(self) -> SkillCategoriesCreateResult:
        """Create skill category"""
        return self._client.post(f"/backend/v3/api/ai/skill_categories")

    def update(self, category_id: str) -> SkillCategoriesUpdateResult:
        """Update skill category"""
        return self._client.patch(f"/backend/v3/api/ai/skill_categories/{serialize_path_parameter(category_id, {'name': 'categoryId', 'style': 'simple', 'explode': False})}")

class AiSkillPackagesApi:
    """ai ai.skill_packages API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.artifacts = AiSkillPackagesArtifactsApi(client)


    def create(self) -> SkillPackagesCreateResult:
        """Create skill package"""
        return self._client.post(f"/backend/v3/api/ai/skill_packages")

    def delete(self, package_id: str) -> None:
        """Delete skill package"""
        return self._client.delete(f"/backend/v3/api/ai/skill_packages/{serialize_path_parameter(package_id, {'name': 'packageId', 'style': 'simple', 'explode': False})}")

    def update(self, package_id: str) -> SkillPackagesUpdateResult:
        """Update skill package"""
        return self._client.patch(f"/backend/v3/api/ai/skill_packages/{serialize_path_parameter(package_id, {'name': 'packageId', 'style': 'simple', 'explode': False})}")

class AiSkillPackagesArtifactsApi:
    """ai ai.skill_packages.artifacts API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, package_id: str) -> SkillPackagesArtifactsListResult:
        """List package artifacts"""
        return self._client.get(f"/backend/v3/api/ai/skill_packages/{serialize_path_parameter(package_id, {'name': 'packageId', 'style': 'simple', 'explode': False})}/artifacts")

    def create(self, package_id: str) -> SkillPackagesArtifactsCreateResult:
        """Create skill artifact"""
        return self._client.post(f"/backend/v3/api/ai/skill_packages/{serialize_path_parameter(package_id, {'name': 'packageId', 'style': 'simple', 'explode': False})}/artifacts")

class AiUpstreamAccountGroupsApi:
    """ai ai.upstream_account_groups API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.members = AiUpstreamAccountGroupsMembersApi(client)
        self.prices = AiUpstreamAccountGroupsPricesApi(client)
        self.resources = AiUpstreamAccountGroupsResourcesApi(client)


    def list(self, page: Optional[int] = None, page_size: Optional[int] = None, q: Optional[str] = None) -> UpstreamAccountGroupsListResult:
        """List upstream account groups"""
        query = build_query_string([
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/ai/upstream_account_groups", query))

    def create(self, body: CreateUpstreamAccountGroupRequest, idempotency_key: str) -> UpstreamAccountGroupsCreateResult:
        """Create upstream account group"""
        request_headers = build_request_headers(
            {
                'Idempotency-Key': {'value': idempotency_key, 'style': 'simple', 'explode': False},
            },
            {}
        )
        return self._client.post(f"/backend/v3/api/ai/upstream_account_groups", json=body, headers=request_headers)

    def delete(self, account_group_id: str, if_match: str) -> None:
        """Delete upstream account group"""
        request_headers = build_request_headers(
            {
                'If-Match': {'value': if_match, 'style': 'simple', 'explode': False},
            },
            {}
        )
        return self._client.delete(f"/backend/v3/api/ai/upstream_account_groups/{serialize_path_parameter(account_group_id, {'name': 'accountGroupId', 'style': 'simple', 'explode': False})}", headers=request_headers)

    def retrieve(self, account_group_id: str) -> UpstreamAccountGroupsRetrieveResult:
        """Get upstream account group"""
        return self._client.get(f"/backend/v3/api/ai/upstream_account_groups/{serialize_path_parameter(account_group_id, {'name': 'accountGroupId', 'style': 'simple', 'explode': False})}")

    def update(self, account_group_id: str, body: UpdateUpstreamAccountGroupRequest, if_match: str) -> UpstreamAccountGroupsUpdateResult:
        """Update upstream account group"""
        request_headers = build_request_headers(
            {
                'If-Match': {'value': if_match, 'style': 'simple', 'explode': False},
            },
            {}
        )
        return self._client.patch(f"/backend/v3/api/ai/upstream_account_groups/{serialize_path_parameter(account_group_id, {'name': 'accountGroupId', 'style': 'simple', 'explode': False})}", json=body, headers=request_headers)

    def explain(self, account_group_id: str, body: ExplainUpstreamAccountGroupRouteRequest) -> UpstreamAccountGroupsExplainResult:
        """Explain upstream account group route"""
        return self._client.post(f"/backend/v3/api/ai/upstream_account_groups/{serialize_path_parameter(account_group_id, {'name': 'accountGroupId', 'style': 'simple', 'explode': False})}/route_explain", json=body)

class AiUpstreamAccountGroupsMembersApi:
    """ai ai.upstream_account_groups.members API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, account_group_id: str) -> UpstreamAccountGroupsMembersListResult:
        """List upstream account group members"""
        return self._client.get(f"/backend/v3/api/ai/upstream_account_groups/{serialize_path_parameter(account_group_id, {'name': 'accountGroupId', 'style': 'simple', 'explode': False})}/members")

    def update(self, account_group_id: str, body: ReplaceUpstreamAccountGroupMembersRequest, if_match: str) -> UpstreamAccountGroupsMembersUpdateResult:
        """Update upstream account group members"""
        request_headers = build_request_headers(
            {
                'If-Match': {'value': if_match, 'style': 'simple', 'explode': False},
            },
            {}
        )
        return self._client.put(f"/backend/v3/api/ai/upstream_account_groups/{serialize_path_parameter(account_group_id, {'name': 'accountGroupId', 'style': 'simple', 'explode': False})}/members", json=body, headers=request_headers)

class AiUpstreamAccountGroupsPricesApi:
    """ai ai.upstream_account_groups.prices API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, account_group_id: str) -> UpstreamAccountGroupsPricesListResult:
        """List upstream account group prices"""
        return self._client.get(f"/backend/v3/api/ai/upstream_account_groups/{serialize_path_parameter(account_group_id, {'name': 'accountGroupId', 'style': 'simple', 'explode': False})}/prices")

    def update(self, account_group_id: str, body: ReplaceUpstreamAccountGroupResourcePricesRequest, if_match: str) -> UpstreamAccountGroupsPricesUpdateResult:
        """Update upstream account group prices"""
        request_headers = build_request_headers(
            {
                'If-Match': {'value': if_match, 'style': 'simple', 'explode': False},
            },
            {}
        )
        return self._client.put(f"/backend/v3/api/ai/upstream_account_groups/{serialize_path_parameter(account_group_id, {'name': 'accountGroupId', 'style': 'simple', 'explode': False})}/prices", json=body, headers=request_headers)

class AiUpstreamAccountGroupsResourcesApi:
    """ai ai.upstream_account_groups.resources API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, account_group_id: str) -> UpstreamAccountGroupsResourcesListResult:
        """List upstream account group resources"""
        return self._client.get(f"/backend/v3/api/ai/upstream_account_groups/{serialize_path_parameter(account_group_id, {'name': 'accountGroupId', 'style': 'simple', 'explode': False})}/resources")

    def update(self, account_group_id: str, body: ReplaceUpstreamAccountGroupResourcesRequest, if_match: str) -> UpstreamAccountGroupsResourcesUpdateResult:
        """Update upstream account group resources"""
        request_headers = build_request_headers(
            {
                'If-Match': {'value': if_match, 'style': 'simple', 'explode': False},
            },
            {}
        )
        return self._client.put(f"/backend/v3/api/ai/upstream_account_groups/{serialize_path_parameter(account_group_id, {'name': 'accountGroupId', 'style': 'simple', 'explode': False})}/resources", json=body, headers=request_headers)

class AiUpstreamAccountsApi:
    """ai ai.upstream_accounts API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.credentials = AiUpstreamAccountsCredentialsApi(client)
        self.resources = AiUpstreamAccountsResourcesApi(client)


    def list(self, page: Optional[int] = None, page_size: Optional[int] = None, q: Optional[str] = None) -> UpstreamAccountsListResult:
        """List upstream accounts"""
        query = build_query_string([
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/ai/upstream_accounts", query))

    def create(self, body: CreateUpstreamAccountRequest, idempotency_key: str) -> UpstreamAccountsCreateResult:
        """Create upstream account"""
        request_headers = build_request_headers(
            {
                'Idempotency-Key': {'value': idempotency_key, 'style': 'simple', 'explode': False},
            },
            {}
        )
        return self._client.post(f"/backend/v3/api/ai/upstream_accounts", json=body, headers=request_headers)

    def delete(self, account_id: str, if_match: str) -> None:
        """Delete upstream account"""
        request_headers = build_request_headers(
            {
                'If-Match': {'value': if_match, 'style': 'simple', 'explode': False},
            },
            {}
        )
        return self._client.delete(f"/backend/v3/api/ai/upstream_accounts/{serialize_path_parameter(account_id, {'name': 'accountId', 'style': 'simple', 'explode': False})}", headers=request_headers)

    def retrieve(self, account_id: str) -> UpstreamAccountsRetrieveResult:
        """Get upstream account"""
        return self._client.get(f"/backend/v3/api/ai/upstream_accounts/{serialize_path_parameter(account_id, {'name': 'accountId', 'style': 'simple', 'explode': False})}")

    def update(self, account_id: str, body: UpdateUpstreamAccountRequest, if_match: str) -> UpstreamAccountsUpdateResult:
        """Update upstream account"""
        request_headers = build_request_headers(
            {
                'If-Match': {'value': if_match, 'style': 'simple', 'explode': False},
            },
            {}
        )
        return self._client.patch(f"/backend/v3/api/ai/upstream_accounts/{serialize_path_parameter(account_id, {'name': 'accountId', 'style': 'simple', 'explode': False})}", json=body, headers=request_headers)

    def verify(self, account_id: str, body: VerifyUpstreamAccountRequest) -> UpstreamAccountsVerifyResult:
        """Verify upstream account"""
        return self._client.post(f"/backend/v3/api/ai/upstream_accounts/{serialize_path_parameter(account_id, {'name': 'accountId', 'style': 'simple', 'explode': False})}/verify", json=body)

class AiUpstreamAccountsCredentialsApi:
    """ai ai.upstream_accounts.credentials API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.secrets = AiUpstreamAccountsCredentialsSecretsApi(client)


    def list(self, account_id: str, page: Optional[int] = None, page_size: Optional[int] = None, q: Optional[str] = None) -> UpstreamAccountsCredentialsListResult:
        """List upstream account credentials"""
        query = build_query_string([
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/ai/upstream_accounts/{serialize_path_parameter(account_id, {'name': 'accountId', 'style': 'simple', 'explode': False})}/credentials", query))

    def create(self, account_id: str, body: CreateUpstreamAccountCredentialRequest, idempotency_key: str) -> UpstreamAccountsCredentialsCreateResult:
        """Create upstream account credential"""
        request_headers = build_request_headers(
            {
                'Idempotency-Key': {'value': idempotency_key, 'style': 'simple', 'explode': False},
            },
            {}
        )
        return self._client.post(f"/backend/v3/api/ai/upstream_accounts/{serialize_path_parameter(account_id, {'name': 'accountId', 'style': 'simple', 'explode': False})}/credentials", json=body, headers=request_headers)

    def delete(self, account_id: str, credential_id: str) -> None:
        """Delete upstream account credential"""
        return self._client.delete(f"/backend/v3/api/ai/upstream_accounts/{serialize_path_parameter(account_id, {'name': 'accountId', 'style': 'simple', 'explode': False})}/credentials/{serialize_path_parameter(credential_id, {'name': 'credentialId', 'style': 'simple', 'explode': False})}")

class AiUpstreamAccountsCredentialsSecretsApi:
    """ai ai.upstream_accounts.credentials.secrets API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def retrieve(self, account_id: str, credential_id: str) -> UpstreamAccountsCredentialsSecretsRetrieveResult:
        """Reveal upstream account credential secret"""
        return self._client.get(f"/backend/v3/api/ai/upstream_accounts/{serialize_path_parameter(account_id, {'name': 'accountId', 'style': 'simple', 'explode': False})}/credentials/{serialize_path_parameter(credential_id, {'name': 'credentialId', 'style': 'simple', 'explode': False})}/secret")

class AiUpstreamAccountsResourcesApi:
    """ai ai.upstream_accounts.resources API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, account_id: str) -> UpstreamAccountsResourcesListResult:
        """List upstream account resources"""
        return self._client.get(f"/backend/v3/api/ai/upstream_accounts/{serialize_path_parameter(account_id, {'name': 'accountId', 'style': 'simple', 'explode': False})}/resources")

    def update(self, account_id: str, body: ReplaceUpstreamAccountResourcesRequest, if_match: str) -> UpstreamAccountsResourcesUpdateResult:
        """Update upstream account resources"""
        request_headers = build_request_headers(
            {
                'If-Match': {'value': if_match, 'style': 'simple', 'explode': False},
            },
            {}
        )
        return self._client.put(f"/backend/v3/api/ai/upstream_accounts/{serialize_path_parameter(account_id, {'name': 'accountId', 'style': 'simple', 'explode': False})}/resources", json=body, headers=request_headers)

class AiUpstreamResourceCatalogApi:
    """ai ai.upstream_resource_catalog API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def retrieve(self) -> UpstreamResourceCatalogRetrieveResult:
        """List upstream resource catalog"""
        return self._client.get(f"/backend/v3/api/ai/upstream_resource_catalog")

class AiUpstreamSuppliersApi:
    """ai ai.upstream_suppliers API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.auth_methods = AiUpstreamSuppliersAuthMethodsApi(client)
        self.endpoints = AiUpstreamSuppliersEndpointsApi(client)
        self.recharge = AiUpstreamSuppliersRechargeApi(client)
        self.resources = AiUpstreamSuppliersResourcesApi(client)


    def list(self, page: Optional[int] = None, page_size: Optional[int] = None, q: Optional[str] = None) -> UpstreamSuppliersListResult:
        """List upstream suppliers"""
        query = build_query_string([
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/ai/upstream_suppliers", query))

    def create(self, body: CreateUpstreamSupplierRequest, idempotency_key: str) -> UpstreamSuppliersCreateResult:
        """Create upstream supplier"""
        request_headers = build_request_headers(
            {
                'Idempotency-Key': {'value': idempotency_key, 'style': 'simple', 'explode': False},
            },
            {}
        )
        return self._client.post(f"/backend/v3/api/ai/upstream_suppliers", json=body, headers=request_headers)

    def delete(self, supplier_id: str, if_match: str) -> None:
        """Delete upstream supplier"""
        request_headers = build_request_headers(
            {
                'If-Match': {'value': if_match, 'style': 'simple', 'explode': False},
            },
            {}
        )
        return self._client.delete(f"/backend/v3/api/ai/upstream_suppliers/{serialize_path_parameter(supplier_id, {'name': 'supplierId', 'style': 'simple', 'explode': False})}", headers=request_headers)

    def retrieve(self, supplier_id: str) -> UpstreamSuppliersRetrieveResult:
        """Get upstream supplier"""
        return self._client.get(f"/backend/v3/api/ai/upstream_suppliers/{serialize_path_parameter(supplier_id, {'name': 'supplierId', 'style': 'simple', 'explode': False})}")

    def update(self, supplier_id: str, body: UpdateUpstreamSupplierRequest, if_match: str) -> UpstreamSuppliersUpdateResult:
        """Update upstream supplier"""
        request_headers = build_request_headers(
            {
                'If-Match': {'value': if_match, 'style': 'simple', 'explode': False},
            },
            {}
        )
        return self._client.patch(f"/backend/v3/api/ai/upstream_suppliers/{serialize_path_parameter(supplier_id, {'name': 'supplierId', 'style': 'simple', 'explode': False})}", json=body, headers=request_headers)

class AiUpstreamSuppliersAuthMethodsApi:
    """ai ai.upstream_suppliers.auth_methods API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, supplier_id: str) -> UpstreamSuppliersAuthMethodsListResult:
        """List upstream supplier auth methods"""
        return self._client.get(f"/backend/v3/api/ai/upstream_suppliers/{serialize_path_parameter(supplier_id, {'name': 'supplierId', 'style': 'simple', 'explode': False})}/auth_methods")

    def update(self, supplier_id: str, body: ReplaceUpstreamSupplierAuthMethodsRequest, if_match: str) -> UpstreamSuppliersAuthMethodsUpdateResult:
        """Update upstream supplier auth methods"""
        request_headers = build_request_headers(
            {
                'If-Match': {'value': if_match, 'style': 'simple', 'explode': False},
            },
            {}
        )
        return self._client.put(f"/backend/v3/api/ai/upstream_suppliers/{serialize_path_parameter(supplier_id, {'name': 'supplierId', 'style': 'simple', 'explode': False})}/auth_methods", json=body, headers=request_headers)

class AiUpstreamSuppliersEndpointsApi:
    """ai ai.upstream_suppliers.endpoints API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, supplier_id: str) -> UpstreamSuppliersEndpointsListResult:
        """List upstream supplier endpoints"""
        return self._client.get(f"/backend/v3/api/ai/upstream_suppliers/{serialize_path_parameter(supplier_id, {'name': 'supplierId', 'style': 'simple', 'explode': False})}/endpoints")

    def update(self, supplier_id: str, body: ReplaceUpstreamSupplierEndpointsRequest, if_match: str) -> UpstreamSuppliersEndpointsUpdateResult:
        """Update upstream supplier endpoints"""
        request_headers = build_request_headers(
            {
                'If-Match': {'value': if_match, 'style': 'simple', 'explode': False},
            },
            {}
        )
        return self._client.put(f"/backend/v3/api/ai/upstream_suppliers/{serialize_path_parameter(supplier_id, {'name': 'supplierId', 'style': 'simple', 'explode': False})}/endpoints", json=body, headers=request_headers)

class AiUpstreamSuppliersRechargeApi:
    """ai ai.upstream_suppliers.recharge API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.orders = AiUpstreamSuppliersRechargeOrdersApi(client)


    def retrieve(self, supplier_id: str) -> UpstreamSuppliersRechargeRetrieveResult:
        """Get upstream supplier recharge"""
        return self._client.get(f"/backend/v3/api/ai/upstream_suppliers/{serialize_path_parameter(supplier_id, {'name': 'supplierId', 'style': 'simple', 'explode': False})}/recharge")

class AiUpstreamSuppliersRechargeOrdersApi:
    """ai ai.upstream_suppliers.recharge.orders API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def create(self, supplier_id: str, body: CreateUpstreamSupplierRechargeOrderRequest, idempotency_key: str) -> UpstreamSuppliersRechargeOrdersCreateResult:
        """Create upstream supplier recharge order"""
        request_headers = build_request_headers(
            {
                'Idempotency-Key': {'value': idempotency_key, 'style': 'simple', 'explode': False},
            },
            {}
        )
        return self._client.post(f"/backend/v3/api/ai/upstream_suppliers/{serialize_path_parameter(supplier_id, {'name': 'supplierId', 'style': 'simple', 'explode': False})}/recharge/orders", json=body, headers=request_headers)

    def retrieve(self, supplier_id: str, order_id: str) -> UpstreamSuppliersRechargeOrdersRetrieveResult:
        """Get upstream supplier recharge order"""
        return self._client.get(f"/backend/v3/api/ai/upstream_suppliers/{serialize_path_parameter(supplier_id, {'name': 'supplierId', 'style': 'simple', 'explode': False})}/recharge/orders/{serialize_path_parameter(order_id, {'name': 'orderId', 'style': 'simple', 'explode': False})}")

class AiUpstreamSuppliersResourcesApi:
    """ai ai.upstream_suppliers.resources API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, supplier_id: str) -> UpstreamSuppliersResourcesListResult:
        """List upstream supplier resources"""
        return self._client.get(f"/backend/v3/api/ai/upstream_suppliers/{serialize_path_parameter(supplier_id, {'name': 'supplierId', 'style': 'simple', 'explode': False})}/resources")

    def update(self, supplier_id: str, body: ReplaceUpstreamSupplierResourcesRequest, if_match: str) -> UpstreamSuppliersResourcesUpdateResult:
        """Update upstream supplier resources"""
        request_headers = build_request_headers(
            {
                'If-Match': {'value': if_match, 'style': 'simple', 'explode': False},
            },
            {}
        )
        return self._client.put(f"/backend/v3/api/ai/upstream_suppliers/{serialize_path_parameter(supplier_id, {'name': 'supplierId', 'style': 'simple', 'explode': False})}/resources", json=body, headers=request_headers)
