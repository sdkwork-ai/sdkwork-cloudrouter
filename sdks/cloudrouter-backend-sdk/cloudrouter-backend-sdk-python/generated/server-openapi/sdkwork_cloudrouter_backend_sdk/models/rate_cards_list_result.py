from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_rate_card_list_response import AdminRateCardListResponse


@dataclass
class RateCardsListResult:
    """Rate cards list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
