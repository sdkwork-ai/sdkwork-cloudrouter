from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class IpLimitRuleItem:
    """IpLimitRuleItem contract."""
    block_duration: str
    id: str
    rpm: float
    rps: float
    rule_name: str
    status: str
    target_ip: str
