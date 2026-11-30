from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_official_rate_anchor import AdminOfficialRateAnchor
    from .admin_pricing_rule import AdminPricingRule


@dataclass
class AdminPriceSettingResolution:
    """Admin price setting resolution schema exposed by Cloud Router."""
    currency_code: str
    official: AdminOfficialRateAnchor
    pricing_plan_code: str
    pricing_plan_id: str
    region_code: str
    region_fallback: bool
    resolved_unit_price: str
    source: str
    rule: Optional[AdminPricingRule] = None
