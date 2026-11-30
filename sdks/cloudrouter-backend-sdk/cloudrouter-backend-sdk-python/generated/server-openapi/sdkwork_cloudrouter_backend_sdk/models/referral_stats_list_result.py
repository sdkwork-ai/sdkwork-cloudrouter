from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_referral_stat_list_response import AdminReferralStatListResponse


@dataclass
class ReferralStatsListResult:
    """Referral stats list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
