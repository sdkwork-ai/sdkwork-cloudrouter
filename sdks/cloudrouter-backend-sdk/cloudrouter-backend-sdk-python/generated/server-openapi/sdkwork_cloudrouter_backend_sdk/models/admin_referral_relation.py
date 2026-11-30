from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminReferralRelation:
    """Admin referral relation schema exposed by Cloud Router."""
    claimed_at: str
    id: str
    invite_code: str
    invitee: str
    inviter: str
    reward_status: str
    source: str
