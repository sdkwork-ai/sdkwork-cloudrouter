from typing import Any, Dict, List, Optional
from ..http_client import HttpClient
from ..models import CompleteRuntimeInvocationRequest, CreateRuntimeArtifactRequest, CreateRuntimeEventRequest, CreateRuntimeInvocationRequest, InvocationsArtifactsCreateResult, InvocationsArtifactsListResult, InvocationsCompletionsCreateResult, InvocationsCreateResult, InvocationsEventsCreateResult, InvocationsEventsListResult, InvocationsEventsStreamRetrieveResult, InvocationsListResult, InvocationsRetrieveResult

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



class RuntimeApi:
    """runtime runtime API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.invocations = RuntimeInvocationsApi(client)


class RuntimeInvocationsApi:
    """runtime runtime.invocations API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.artifacts = RuntimeInvocationsArtifactsApi(client)
        self.completions = RuntimeInvocationsCompletionsApi(client)
        self.events = RuntimeInvocationsEventsApi(client)


    def list(self, cursor: Optional[str] = None, page_size: Optional[int] = None, conversation_id: Optional[str] = None, chat_turn_id: Optional[str] = None, agent_session_id: Optional[str] = None, runtime: Optional[str] = None, status: Optional[str] = None) -> InvocationsListResult:
        """List runtime invocations"""
        query = build_query_string([
            {'name': 'cursor', 'value': cursor, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'conversation_id', 'value': conversation_id, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'chat_turn_id', 'value': chat_turn_id, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'agent_session_id', 'value': agent_session_id, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'runtime', 'value': runtime, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'status', 'value': status, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/app/v3/api/runtime/invocations", query))

    def create(self, body: CreateRuntimeInvocationRequest) -> InvocationsCreateResult:
        """Create runtime invocation"""
        return self._client.post(f"/app/v3/api/runtime/invocations", json=body)

    def retrieve(self, invocation_id: str) -> InvocationsRetrieveResult:
        """Retrieve runtime invocation"""
        return self._client.get(f"/app/v3/api/runtime/invocations/{serialize_path_parameter(invocation_id, {'name': 'invocationId', 'style': 'simple', 'explode': False})}")

class RuntimeInvocationsArtifactsApi:
    """runtime runtime.invocations.artifacts API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, invocation_id: str, page: Optional[int] = None, page_size: Optional[int] = None) -> InvocationsArtifactsListResult:
        """List runtime artifacts"""
        query = build_query_string([
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/app/v3/api/runtime/invocations/{serialize_path_parameter(invocation_id, {'name': 'invocationId', 'style': 'simple', 'explode': False})}/artifacts", query))

    def create(self, invocation_id: str, body: CreateRuntimeArtifactRequest) -> InvocationsArtifactsCreateResult:
        """Create runtime artifact"""
        return self._client.post(f"/app/v3/api/runtime/invocations/{serialize_path_parameter(invocation_id, {'name': 'invocationId', 'style': 'simple', 'explode': False})}/artifacts", json=body)

class RuntimeInvocationsCompletionsApi:
    """runtime runtime.invocations.completions API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def create(self, invocation_id: str, body: CompleteRuntimeInvocationRequest) -> InvocationsCompletionsCreateResult:
        """Complete runtime invocation"""
        return self._client.post(f"/app/v3/api/runtime/invocations/{serialize_path_parameter(invocation_id, {'name': 'invocationId', 'style': 'simple', 'explode': False})}/completions", json=body)

class RuntimeInvocationsEventsApi:
    """runtime runtime.invocations.events API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.stream = RuntimeInvocationsEventsStreamApi(client)


    def list(self, invocation_id: str, page: Optional[int] = None, page_size: Optional[int] = None) -> InvocationsEventsListResult:
        """List runtime events"""
        query = build_query_string([
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/app/v3/api/runtime/invocations/{serialize_path_parameter(invocation_id, {'name': 'invocationId', 'style': 'simple', 'explode': False})}/events", query))

    def create(self, invocation_id: str, body: CreateRuntimeEventRequest) -> InvocationsEventsCreateResult:
        """Create runtime event"""
        return self._client.post(f"/app/v3/api/runtime/invocations/{serialize_path_parameter(invocation_id, {'name': 'invocationId', 'style': 'simple', 'explode': False})}/events", json=body)

class RuntimeInvocationsEventsStreamApi:
    """runtime runtime.invocations.events.stream API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def retrieve(self, invocation_id: str, after_event_no: Optional[str] = None) -> InvocationsEventsStreamRetrieveResult:
        """Stream runtime events"""
        query = build_query_string([
            {'name': 'after_event_no', 'value': after_event_no, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/app/v3/api/runtime/invocations/{serialize_path_parameter(invocation_id, {'name': 'invocationId', 'style': 'simple', 'explode': False})}/events/stream", query))
