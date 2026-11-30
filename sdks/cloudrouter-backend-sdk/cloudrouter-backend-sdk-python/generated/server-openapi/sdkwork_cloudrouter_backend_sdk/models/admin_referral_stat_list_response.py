from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_referral_stat import AdminReferralStat
    from .page_info import PageInfo


@dataclass
class AdminReferralStatListResponse:
    """Admin referral stat list response schema exposed by Cloud Router."""
    items: List[AdminReferralStat]
    page_info: PageInfo
