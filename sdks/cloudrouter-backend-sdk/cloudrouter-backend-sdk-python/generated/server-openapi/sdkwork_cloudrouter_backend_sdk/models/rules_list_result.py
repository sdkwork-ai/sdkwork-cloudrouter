from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_pricing_rule_list_response import AdminPricingRuleListResponse


@dataclass
class RulesListResult:
    """Rules list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
