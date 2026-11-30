from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_referral_strategy import AdminReferralStrategy


@dataclass
class ReferralStrategiesRetrieveResult:
    """Referral strategies retrieve result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
