from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpstreamAccountGroupMember:
    """Upstream account group member schema exposed by Cloud Router."""
    account_code: str
    account_id: str
    account_name: str
    cost_multiplier_override: Optional[str]
    enabled: bool
    id: str
    priority: int
    routing_weight: int
    status: int
