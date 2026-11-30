from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_exchange_rule import AdminExchangeRule
    from .page_info import PageInfo


@dataclass
class AdminExchangeRuleListResponse:
    """Admin exchange rule list response schema exposed by Cloud Router."""
    items: List[AdminExchangeRule]
    page_info: PageInfo
