from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_referral_strategy import AdminReferralStrategy
    from .page_info import PageInfo


@dataclass
class AdminReferralStrategyListResponse:
    """Admin referral strategy list response schema exposed by Cloud Router."""
    items: List[AdminReferralStrategy]
    page_info: PageInfo
