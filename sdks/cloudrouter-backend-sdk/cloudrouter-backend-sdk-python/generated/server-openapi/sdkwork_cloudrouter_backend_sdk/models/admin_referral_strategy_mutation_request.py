from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminReferralStrategyMutationRequest:
    """Admin referral strategy mutation request schema exposed by Cloud Router."""
    description: Optional[str] = None
    ends_at: Optional[str] = None
    max_rewards_per_inviter: Optional[int] = None
    name: Optional[str] = None
    reward_target: Optional[str] = None
    reward_type: Optional[str] = None
    reward_value: Optional[str] = None
    starts_at: Optional[str] = None
    status: Optional[str] = None
    trigger_event: Optional[str] = None
