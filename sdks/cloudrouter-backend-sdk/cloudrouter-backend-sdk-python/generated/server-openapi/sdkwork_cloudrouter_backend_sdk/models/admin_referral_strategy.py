from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminReferralStrategy:
    """Admin referral strategy schema exposed by Cloud Router."""
    description: str
    ends_at: str
    id: str
    max_rewards_per_inviter: str
    name: str
    reward_target: str
    reward_type: str
    reward_value: str
    starts_at: str
    status: str
    trigger_event: str
    updated_at: str
