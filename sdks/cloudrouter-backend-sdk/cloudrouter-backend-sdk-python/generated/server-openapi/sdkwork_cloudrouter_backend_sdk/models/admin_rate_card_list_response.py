from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_rate_card import AdminRateCard
    from .page_info import PageInfo


@dataclass
class AdminRateCardListResponse:
    """Admin rate card list response schema exposed by Cloud Router."""
    items: List[AdminRateCard]
    page_info: PageInfo
