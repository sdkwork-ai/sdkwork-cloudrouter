from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_group_billing_schedule import UpstreamAccountGroupBillingSchedule


@dataclass
class UpstreamAccountGroupResourcePrice:
    """Upstream account group resource price schema exposed by Cloud Router."""
    account_group_code_snapshot: str
    account_group_id: str
    catalog_key: str
    currency_code: str
    effective_from: str
    effective_to: Optional[str]
    id: str
    markup_amount: str
    meter_code: str
    multiplier: str
    operation_code: str
    price_mode: str
    provider_code: str
    region_code: str
    resource_type: str
    status: int
    unit_price_override: Optional[str]
    uuid: str
    billing_schedule: Optional[UpstreamAccountGroupBillingSchedule] = None
