from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpstreamRechargeBalance:
    """Live balance of the relay account that owns the recharge API key."""
    amount: str
    checked_at: str
    currency_code: Optional[str]
    frozen: str
    unit: str
