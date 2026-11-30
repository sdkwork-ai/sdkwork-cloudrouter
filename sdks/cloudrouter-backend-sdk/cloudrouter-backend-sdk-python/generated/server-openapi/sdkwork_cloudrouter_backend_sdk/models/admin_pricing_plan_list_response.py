from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_pricing_plan import AdminPricingPlan
    from .page_info import PageInfo


@dataclass
class AdminPricingPlanListResponse:
    """Admin pricing plan list response schema exposed by Cloud Router."""
    items: List[AdminPricingPlan]
    page_info: PageInfo
