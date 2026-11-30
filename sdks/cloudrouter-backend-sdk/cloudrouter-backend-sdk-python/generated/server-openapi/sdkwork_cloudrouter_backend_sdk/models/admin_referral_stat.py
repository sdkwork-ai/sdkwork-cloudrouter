from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminReferralStat:
    """Admin referral stat schema exposed by Cloud Router."""
    bonus_awarded: str
    id: str
    inviter: str
    link: str
    total_invited: str
    total_revenue: str
