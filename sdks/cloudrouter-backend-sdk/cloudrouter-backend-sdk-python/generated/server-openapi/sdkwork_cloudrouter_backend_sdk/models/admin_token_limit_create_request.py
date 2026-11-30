from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminTokenLimitCreateRequest:
    """AdminTokenLimitCreateRequest contract."""
    burst: float
    key_prefix: str
    rpd: float
    rps: float
    user: str
