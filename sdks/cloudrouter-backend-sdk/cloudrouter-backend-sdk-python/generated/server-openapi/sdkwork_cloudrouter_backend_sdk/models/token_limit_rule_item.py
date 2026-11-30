from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class TokenLimitRuleItem:
    """TokenLimitRuleItem contract."""
    burst: float
    id: str
    key_prefix: str
    rpd: float
    rps: float
    status: str
    user: str
