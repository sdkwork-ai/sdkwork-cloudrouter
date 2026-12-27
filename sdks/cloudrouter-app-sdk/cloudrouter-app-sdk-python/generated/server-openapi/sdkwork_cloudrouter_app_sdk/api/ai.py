from typing import Any, Dict, List, Optional
from ..http_client import HttpClient
from ..models import AppRoutingModelGroupDefaultRequest, DashboardOverviewRetrieveResult, GatewayTracesListResult, PricingRatesListResult, RoutingAccountGroupsListResult, RoutingApiKeysListResult, RoutingModelGroupCatalogRetrieveResult, RoutingModelGroupDefaultsRetrieveResult, RoutingModelGroupDefaultsUpdateResult, RoutingModelGroupsRetrieveResult, RoutingRequestTracesListResult, RoutingUsageRetrieveResult, SettlementsDashboardRetrieveResult, UsageLogsListResult

def _append_query_string(path: str, raw_query_string: str) -> str:
    query = raw_query_string.lstrip('?')
    if not query:
        return path
    separator = '&' if '?' in path else '?'
    return f"{path}{separator}{query}"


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



class AiApi:
    """ai ai API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.dashboard = AiDashboardApi(client)
        self.gateway = AiGatewayApi(client)
        self.pricing = AiPricingApi(client)
        self.routing = AiRoutingApi(client)
        self.settlements = AiSettlementsApi(client)
        self.usage = AiUsageApi(client)


class AiDashboardApi:
    """ai ai.dashboard API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.overview = AiDashboardOverviewApi(client)


class AiDashboardOverviewApi:
    """ai ai.dashboard.overview API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def retrieve(self, time_range: Optional[str] = None, start_time: Optional[str] = None, end_time: Optional[str] = None) -> DashboardOverviewRetrieveResult:
        """List dashboard overview"""
        query = build_query_string([
            {'name': 'time_range', 'value': time_range, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'start_time', 'value': start_time, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'end_time', 'value': end_time, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/app/v3/api/ai/dashboard/overview", query))

class AiGatewayApi:
    """ai ai.gateway API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.traces = AiGatewayTracesApi(client)


class AiGatewayTracesApi:
    """ai ai.gateway.traces API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, cursor: Optional[str] = None, page_size: Optional[int] = None, q: Optional[str] = None) -> GatewayTracesListResult:
        """List traces"""
        query = build_query_string([
            {'name': 'cursor', 'value': cursor, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/app/v3/api/ai/gateway/traces", query))

class AiPricingApi:
    """ai ai.pricing API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.rates = AiPricingRatesApi(client)


class AiPricingRatesApi:
    """ai ai.pricing.rates API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, category: Optional[str] = None, q: Optional[str] = None, vendor_code: Optional[str] = None, region_code: Optional[str] = None, meter_code: Optional[str] = None, currency_code: Optional[str] = None, page: Optional[int] = None, page_size: Optional[int] = None) -> PricingRatesListResult:
        """List official pricing rates"""
        query = build_query_string([
            {'name': 'category', 'value': category, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'vendor_code', 'value': vendor_code, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'region_code', 'value': region_code, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'meter_code', 'value': meter_code, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'currency_code', 'value': currency_code, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/app/v3/api/ai/pricing/rates", query))

class AiRoutingApi:
    """ai ai.routing API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.account_groups = AiRoutingAccountGroupsApi(client)
        self.api_keys = AiRoutingApiKeysApi(client)
        self.model_group_catalog = AiRoutingModelGroupCatalogApi(client)
        self.model_group_defaults = AiRoutingModelGroupDefaultsApi(client)
        self.model_groups = AiRoutingModelGroupsApi(client)
        self.request_traces = AiRoutingRequestTracesApi(client)
        self.usage = AiRoutingUsageApi(client)


class AiRoutingAccountGroupsApi:
    """ai ai.routing.account_groups API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, page: Optional[int] = None, page_size: Optional[int] = None, q: Optional[str] = None) -> RoutingAccountGroupsListResult:
        """List routing account groups"""
        query = build_query_string([
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/app/v3/api/ai/routing/account_groups", query))

class AiRoutingApiKeysApi:
    """ai ai.routing.api_keys API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, page: Optional[int] = None, page_size: Optional[int] = None, q: Optional[str] = None) -> RoutingApiKeysListResult:
        """List routing API keys"""
        query = build_query_string([
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/app/v3/api/ai/routing/api_keys", query))

class AiRoutingModelGroupCatalogApi:
    """ai ai.routing.model_group_catalog API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def retrieve(self, modality: Optional[str] = None, vendor_code: Optional[str] = None) -> RoutingModelGroupCatalogRetrieveResult:
        """List model group catalog"""
        query = build_query_string([
            {'name': 'modality', 'value': modality, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'vendor_code', 'value': vendor_code, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/app/v3/api/ai/routing/model_group_catalog", query))

class AiRoutingModelGroupDefaultsApi:
    """ai ai.routing.model_group_defaults API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def retrieve(self) -> RoutingModelGroupDefaultsRetrieveResult:
        """List model group defaults"""
        return self._client.get(f"/app/v3/api/ai/routing/model_group_defaults")

    def update(self, body: AppRoutingModelGroupDefaultRequest) -> RoutingModelGroupDefaultsUpdateResult:
        """Set model group default"""
        return self._client.put(f"/app/v3/api/ai/routing/model_group_defaults", json=body)

class AiRoutingModelGroupsApi:
    """ai ai.routing.model_groups API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def retrieve(self, model: str) -> RoutingModelGroupsRetrieveResult:
        """List model groups"""
        query = build_query_string([
            {'name': 'model', 'value': model, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/app/v3/api/ai/routing/model_groups", query))

class AiRoutingRequestTracesApi:
    """ai ai.routing.request_traces API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, cursor: Optional[str] = None, page_size: Optional[int] = None, q: Optional[str] = None) -> RoutingRequestTracesListResult:
        """List routing request traces"""
        query = build_query_string([
            {'name': 'cursor', 'value': cursor, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/app/v3/api/ai/routing/request_traces", query))

class AiRoutingUsageApi:
    """ai ai.routing.usage API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def retrieve(self) -> RoutingUsageRetrieveResult:
        """List routing usage"""
        return self._client.get(f"/app/v3/api/ai/routing/usage")

class AiSettlementsApi:
    """ai ai.settlements API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.dashboard = AiSettlementsDashboardApi(client)


class AiSettlementsDashboardApi:
    """ai ai.settlements.dashboard API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def retrieve(self, year: Optional[str] = None) -> SettlementsDashboardRetrieveResult:
        """List settlements dashboard"""
        query = build_query_string([
            {'name': 'year', 'value': year, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/app/v3/api/ai/settlements/dashboard", query))

class AiUsageApi:
    """ai ai.usage API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.logs = AiUsageLogsApi(client)


class AiUsageLogsApi:
    """ai ai.usage.logs API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, cursor: Optional[str] = None, page_size: Optional[int] = None, q: Optional[str] = None, status: Optional[str] = None, start_time: Optional[str] = None, end_time: Optional[str] = None, membership_seat_assignment_id: Optional[str] = None) -> UsageLogsListResult:
        """List logs"""
        query = build_query_string([
            {'name': 'cursor', 'value': cursor, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'status', 'value': status, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'start_time', 'value': start_time, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'end_time', 'value': end_time, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'membership_seat_assignment_id', 'value': membership_seat_assignment_id, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/app/v3/api/ai/usage/logs", query))
