from typing import Any, Dict, List, Optional
from ..http_client import HttpClient
from ..models import CategoriesCreateResult, CategoriesListResult, InvocationsCreateResult, InvocationsListResult, ServersConnectorsCreateResult, ServersConnectorsListResult, ServersCreateResult, ServersListResult, ServersPromptsCreateResult, ServersResourcesCreateResult, ServersToolsCreateResult, ServersUpdateResult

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





class McpApi:
    """mcp mcp API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.categories = McpCategoriesApi(client)
        self.invocations = McpInvocationsApi(client)
        self.servers = McpServersApi(client)


class McpCategoriesApi:
    """mcp mcp.categories API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self) -> CategoriesListResult:
        """List admin categories"""
        return self._client.get(f"/backend/v3/api/mcp/categories")

    def create(self) -> CategoriesCreateResult:
        """Upsert admin category"""
        return self._client.post(f"/backend/v3/api/mcp/categories")

class McpInvocationsApi:
    """mcp mcp.invocations API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self) -> InvocationsListResult:
        """List admin invocations"""
        return self._client.get(f"/backend/v3/api/mcp/invocations")

    def create(self) -> InvocationsCreateResult:
        """Append admin invocation"""
        return self._client.post(f"/backend/v3/api/mcp/invocations")

class McpServersApi:
    """mcp mcp.servers API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.connectors = McpServersConnectorsApi(client)
        self.prompts = McpServersPromptsApi(client)
        self.resources = McpServersResourcesApi(client)
        self.tools = McpServersToolsApi(client)


    def list(self) -> ServersListResult:
        """List admin servers"""
        return self._client.get(f"/backend/v3/api/mcp/servers")

    def create(self) -> ServersCreateResult:
        """Create admin server"""
        return self._client.post(f"/backend/v3/api/mcp/servers")

    def delete(self, server_key: str) -> None:
        """Delete admin server"""
        return self._client.delete(f"/backend/v3/api/mcp/servers/{serialize_path_parameter(server_key, {'name': 'serverKey', 'style': 'simple', 'explode': False})}")

    def update(self, server_key: str) -> ServersUpdateResult:
        """Update admin server"""
        return self._client.put(f"/backend/v3/api/mcp/servers/{serialize_path_parameter(server_key, {'name': 'serverKey', 'style': 'simple', 'explode': False})}")

class McpServersConnectorsApi:
    """mcp mcp.servers.connectors API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, server_id: str) -> ServersConnectorsListResult:
        """List admin connectors"""
        return self._client.get(f"/backend/v3/api/mcp/servers/{serialize_path_parameter(server_id, {'name': 'serverId', 'style': 'simple', 'explode': False})}/connectors")

    def create(self, server_id: str) -> ServersConnectorsCreateResult:
        """Upsert admin connector"""
        return self._client.post(f"/backend/v3/api/mcp/servers/{serialize_path_parameter(server_id, {'name': 'serverId', 'style': 'simple', 'explode': False})}/connectors")

    def delete(self, server_id: str, connector_key: str) -> None:
        """Delete admin connector"""
        return self._client.delete(f"/backend/v3/api/mcp/servers/{serialize_path_parameter(server_id, {'name': 'serverId', 'style': 'simple', 'explode': False})}/connectors/{serialize_path_parameter(connector_key, {'name': 'connectorKey', 'style': 'simple', 'explode': False})}")

class McpServersPromptsApi:
    """mcp mcp.servers.prompts API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def create(self, server_id: str) -> ServersPromptsCreateResult:
        """Upsert admin prompt"""
        return self._client.post(f"/backend/v3/api/mcp/servers/{serialize_path_parameter(server_id, {'name': 'serverId', 'style': 'simple', 'explode': False})}/prompts")

class McpServersResourcesApi:
    """mcp mcp.servers.resources API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def create(self, server_id: str) -> ServersResourcesCreateResult:
        """Upsert admin resource"""
        return self._client.post(f"/backend/v3/api/mcp/servers/{serialize_path_parameter(server_id, {'name': 'serverId', 'style': 'simple', 'explode': False})}/resources")

class McpServersToolsApi:
    """mcp mcp.servers.tools API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def create(self, server_id: str) -> ServersToolsCreateResult:
        """Upsert admin tool"""
        return self._client.post(f"/backend/v3/api/mcp/servers/{serialize_path_parameter(server_id, {'name': 'serverId', 'style': 'simple', 'explode': False})}/tools")
