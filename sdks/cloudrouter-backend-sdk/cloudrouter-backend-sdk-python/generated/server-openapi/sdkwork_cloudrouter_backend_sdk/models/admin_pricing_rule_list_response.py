from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_pricing_rule import AdminPricingRule
    from .page_info import PageInfo


@dataclass
class AdminPricingRuleListResponse:
    """Admin pricing rule list response schema exposed by Cloud Router."""
    items: List[AdminPricingRule]
    page_info: PageInfo
