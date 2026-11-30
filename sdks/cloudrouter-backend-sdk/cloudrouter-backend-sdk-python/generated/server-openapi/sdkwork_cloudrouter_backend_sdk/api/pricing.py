from typing import Any, Dict, List, Optional
from ..http_client import HttpClient
from ..models import DefaultRegionsCreateResult, DefaultRegionsListResult, DefaultRegionsUpdateResult, OfficialProductsListResult, OfficialRatesListResult, OfficialRatesRefreshResult, PlansCreateResult, PlansListResult, PlansRetrieveResult, PlansUpdateResult, PriceSettingsRetrieveResult, PriceSettingsUpsertResult, PriceSettingUpsertRequest, PricingDefaultRegionCreateRequest, PricingPlanCreateRequest, PricingPlanUpdateRequest, PricingRuleCreateRequest, PricingRuleUpdateRequest, RateCardCreateRequest, RateCardsCreateResult, RateCardsListResult, RateCardsUpdateResult, RateCardUpdateRequest, RulesCreateResult, RulesListResult, RulesUpdateResult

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



class PricingApi:
    """pricing pricing API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.default_regions = PricingDefaultRegionsApi(client)
        self.official_products = PricingOfficialProductsApi(client)
        self.official_rates = PricingOfficialRatesApi(client)
        self.plans = PricingPlansApi(client)
        self.price_settings = PricingPriceSettingsApi(client)
        self.rate_cards = PricingRateCardsApi(client)
        self.rules = PricingRulesApi(client)


class PricingDefaultRegionsApi:
    """pricing pricing.default_regions API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, q: Optional[str] = None, page: Optional[int] = None, page_size: Optional[int] = None) -> DefaultRegionsListResult:
        """List pricing default regions"""
        query = build_query_string([
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/pricing/default_regions", query))

    def create(self, body: PricingDefaultRegionCreateRequest) -> DefaultRegionsCreateResult:
        """Create pricing default region"""
        return self._client.post(f"/backend/v3/api/pricing/default_regions", json=body)

    def delete(self, default_region_id: str) -> None:
        """Delete pricing default region"""
        return self._client.delete(f"/backend/v3/api/pricing/default_regions/{serialize_path_parameter(default_region_id, {'name': 'defaultRegionId', 'style': 'simple', 'explode': False})}")

    def update(self, default_region_id: str, body: PricingDefaultRegionCreateRequest) -> DefaultRegionsUpdateResult:
        """Update pricing default region"""
        return self._client.patch(f"/backend/v3/api/pricing/default_regions/{serialize_path_parameter(default_region_id, {'name': 'defaultRegionId', 'style': 'simple', 'explode': False})}", json=body)

class PricingOfficialProductsApi:
    """pricing pricing.official_products API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, category: Optional[str] = None, q: Optional[str] = None, vendor_codes: Optional[List[str]] = None, region_code: Optional[str] = None, page: Optional[int] = None, page_size: Optional[int] = None) -> OfficialProductsListResult:
        """List admin official pricing products"""
        query = build_query_string([
            {'name': 'category', 'value': category, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'vendor_codes', 'value': vendor_codes, 'style': 'form', 'explode': False, 'allow_reserved': False},
            {'name': 'region_code', 'value': region_code, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/pricing/official_products", query))

class PricingOfficialRatesApi:
    """pricing pricing.official_rates API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, category: Optional[str] = None, q: Optional[str] = None, vendor_code: Optional[str] = None, region_code: Optional[str] = None, meter_code: Optional[str] = None, currency_code: Optional[str] = None, page: Optional[int] = None, page_size: Optional[int] = None) -> OfficialRatesListResult:
        """List admin official pricing rates"""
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
        return self._client.get(_append_query_string(f"/backend/v3/api/pricing/official_rates", query))

    def refresh(self) -> OfficialRatesRefreshResult:
        """Refresh admin official pricing rates"""
        return self._client.post(f"/backend/v3/api/pricing/official_refresh")

class PricingPlansApi:
    """pricing pricing.plans API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, q: Optional[str] = None, base_price_side: Optional[str] = None, status: Optional[str] = None, page: Optional[int] = None, page_size: Optional[int] = None) -> PlansListResult:
        """List pricing plans"""
        query = build_query_string([
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'base_price_side', 'value': base_price_side, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'status', 'value': status, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/pricing/plans", query))

    def create(self, body: PricingPlanCreateRequest) -> PlansCreateResult:
        """Create pricing plan"""
        return self._client.post(f"/backend/v3/api/pricing/plans", json=body)

    def retrieve(self, plan_id: str) -> PlansRetrieveResult:
        """List pricing plan"""
        return self._client.get(f"/backend/v3/api/pricing/plans/{serialize_path_parameter(plan_id, {'name': 'planId', 'style': 'simple', 'explode': False})}")

    def update(self, plan_id: str, body: PricingPlanUpdateRequest) -> PlansUpdateResult:
        """Update pricing plan"""
        return self._client.patch(f"/backend/v3/api/pricing/plans/{serialize_path_parameter(plan_id, {'name': 'planId', 'style': 'simple', 'explode': False})}", json=body)

class PricingPriceSettingsApi:
    """pricing pricing.price_settings API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def retrieve(self, official_rate_code: str, region_code: Optional[str] = None, pricing_plan_id: Optional[str] = None, occurred_at: Optional[str] = None) -> PriceSettingsRetrieveResult:
        """Resolve price setting"""
        query = build_query_string([
            {'name': 'official_rate_code', 'value': official_rate_code, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'region_code', 'value': region_code, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'pricing_plan_id', 'value': pricing_plan_id, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'occurred_at', 'value': occurred_at, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/pricing/price_settings/resolve", query))

    def upsert(self, body: PriceSettingUpsertRequest) -> PriceSettingsUpsertResult:
        """Upsert price setting"""
        return self._client.post(f"/backend/v3/api/pricing/price_settings/upsert", json=body)

class PricingRateCardsApi:
    """pricing pricing.rate_cards API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, subject_type: Optional[str] = None, pricing_plan_id: Optional[str] = None, status: Optional[str] = None, page: Optional[int] = None, page_size: Optional[int] = None) -> RateCardsListResult:
        """List pricing rate cards"""
        query = build_query_string([
            {'name': 'subject_type', 'value': subject_type, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'pricing_plan_id', 'value': pricing_plan_id, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'status', 'value': status, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/pricing/rate_cards", query))

    def create(self, body: RateCardCreateRequest) -> RateCardsCreateResult:
        """Create pricing rate card"""
        return self._client.post(f"/backend/v3/api/pricing/rate_cards", json=body)

    def delete(self, rate_card_id: str) -> None:
        """Delete pricing rate card"""
        return self._client.delete(f"/backend/v3/api/pricing/rate_cards/{serialize_path_parameter(rate_card_id, {'name': 'rateCardId', 'style': 'simple', 'explode': False})}")

    def update(self, rate_card_id: str, body: RateCardUpdateRequest) -> RateCardsUpdateResult:
        """Update pricing rate card"""
        return self._client.patch(f"/backend/v3/api/pricing/rate_cards/{serialize_path_parameter(rate_card_id, {'name': 'rateCardId', 'style': 'simple', 'explode': False})}", json=body)

class PricingRulesApi:
    """pricing pricing.rules API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self, q: Optional[str] = None, pricing_plan_id: Optional[str] = None, status: Optional[str] = None, page: Optional[int] = None, page_size: Optional[int] = None) -> RulesListResult:
        """List pricing rules"""
        query = build_query_string([
            {'name': 'q', 'value': q, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'pricing_plan_id', 'value': pricing_plan_id, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'status', 'value': status, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page', 'value': page, 'style': 'form', 'explode': True, 'allow_reserved': False},
            {'name': 'page_size', 'value': page_size, 'style': 'form', 'explode': True, 'allow_reserved': False},
        ])
        return self._client.get(_append_query_string(f"/backend/v3/api/pricing/rules", query))

    def create(self, body: PricingRuleCreateRequest) -> RulesCreateResult:
        """Create pricing rule"""
        return self._client.post(f"/backend/v3/api/pricing/rules", json=body)

    def delete(self, rule_id: str) -> None:
        """Delete pricing rule"""
        return self._client.delete(f"/backend/v3/api/pricing/rules/{serialize_path_parameter(rule_id, {'name': 'ruleId', 'style': 'simple', 'explode': False})}")

    def update(self, rule_id: str, body: PricingRuleUpdateRequest) -> RulesUpdateResult:
        """Update pricing rule"""
        return self._client.patch(f"/backend/v3/api/pricing/rules/{serialize_path_parameter(rule_id, {'name': 'ruleId', 'style': 'simple', 'explode': False})}", json=body)
