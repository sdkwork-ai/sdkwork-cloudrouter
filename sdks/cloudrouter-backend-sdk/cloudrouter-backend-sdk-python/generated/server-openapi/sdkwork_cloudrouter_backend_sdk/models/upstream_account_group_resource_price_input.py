from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_group_billing_schedule import UpstreamAccountGroupBillingSchedule


@dataclass
class UpstreamAccountGroupResourcePriceInput:
    """Upstream account group resource price input schema exposed by Cloud Router."""
    billing_schedule: Optional[UpstreamAccountGroupBillingSchedule] = None
    catalog_key: Optional[str] = None
    currency_code: Optional[str] = None
    effective_from: Optional[str] = None
    effective_to: Optional[str] = None
    id: Optional[str] = None
    markup_amount: Optional[str] = None
    meter_code: Optional[str] = None
    multiplier: Optional[str] = None
    operation_code: Optional[str] = None
    price_mode: Optional[str] = None
    provider_code: Optional[str] = None
    region_code: Optional[str] = None
    resource_type: Optional[str] = None
    unit_price_override: Optional[str] = None
