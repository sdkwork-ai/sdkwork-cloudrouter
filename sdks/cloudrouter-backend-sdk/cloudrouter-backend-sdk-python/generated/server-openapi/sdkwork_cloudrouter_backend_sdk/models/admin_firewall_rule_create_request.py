from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminFirewallRuleCreateRequest:
    """AdminFirewallRuleCreateRequest contract."""
    reason: str
    type: str
    value: str
