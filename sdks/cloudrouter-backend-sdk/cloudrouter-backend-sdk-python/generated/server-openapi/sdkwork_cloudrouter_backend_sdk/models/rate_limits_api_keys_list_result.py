from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .token_limit_rule_page import TokenLimitRulePage


@dataclass
class RateLimitsApiKeysListResult:
    """Rate limits api keys list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
