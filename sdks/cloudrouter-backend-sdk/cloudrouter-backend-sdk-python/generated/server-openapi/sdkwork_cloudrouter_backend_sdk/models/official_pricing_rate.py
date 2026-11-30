from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .official_pricing_formula import OfficialPricingFormula
    from .official_pricing_rate_condition import OfficialPricingRateCondition
    from .official_pricing_rate_tier import OfficialPricingRateTier


@dataclass
class OfficialPricingRate:
    """Official pricing rate schema exposed by Cloud Router."""
    billability: str
    calculation_mode: str
    charge_timing: str
    conditions: List[OfficialPricingRateCondition]
    currency_code: str
    effective_from: str
    group_codes: List[str]
    meter_code: str
    meter_display_name: str
    minimum_quantity: str
    operation_code: str
    operation_display_name: str
    operation_kind: str
    price_book_code: str
    price_book_version: str
    product_code: str
    product_display_name: str
    product_kind: str
    provider_code: str
    quantity_aggregation: str
    quantity_kind: str
    rate_code: str
    rate_hash: str
    region_code: str
    resource_code: str
    resource_type: str
    source_observed_at: str
    source_url: str
    tiers: List[OfficialPricingRateTier]
    unit_code: str
    unit_price: str
    unit_size: str
    vendor_code: str
    api_format: Optional[str] = None
    capabilities: Optional[List[str]] = None
    catalog_key: Optional[str] = None
    context_tokens: Optional[str] = None
    effective_to: Optional[str] = None
    endpoint_code: Optional[str] = None
    formula: Optional[OfficialPricingFormula] = None
    input_modalities: Optional[List[str]] = None
    max_input_tokens: Optional[str] = None
    max_output_tokens: Optional[str] = None
    output_modalities: Optional[List[str]] = None
    priority: Optional[int] = None
    quantity_step: Optional[str] = None
    rate_variant: Optional[str] = None
    schedule: Optional[Dict[str, Any]] = None
    supports_json_schema: Optional[bool] = None
    supports_streaming: Optional[bool] = None
    supports_tools: Optional[bool] = None
    usage_scopes: Optional[List[str]] = None
