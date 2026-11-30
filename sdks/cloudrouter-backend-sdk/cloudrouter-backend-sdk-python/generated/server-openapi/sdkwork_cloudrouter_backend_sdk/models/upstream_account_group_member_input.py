from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpstreamAccountGroupMemberInput:
    """Upstream account group member input schema exposed by Cloud Router."""
    account_id: str
    cost_multiplier_override: Optional[str] = None
    enabled: Optional[bool] = None
    priority: Optional[int] = None
    routing_weight: Optional[int] = None
    status: Optional[int] = None
