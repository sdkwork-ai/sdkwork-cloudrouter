from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_referral_relation import AdminReferralRelation
    from .page_info import PageInfo


@dataclass
class AdminReferralRelationListResponse:
    """Admin referral relation list response schema exposed by Cloud Router."""
    items: List[AdminReferralRelation]
    page_info: PageInfo
