from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminIpLimitCreateRequest:
    """AdminIpLimitCreateRequest contract."""
    block_duration: str
    rpm: float
    rps: float
    rule_name: str
    target_ip: str
