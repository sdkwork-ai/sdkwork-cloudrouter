from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class FirewallRuleItem:
    """FirewallRuleItem contract."""
    id: str
    reason: str
    time: str
    type: str
    value: str
