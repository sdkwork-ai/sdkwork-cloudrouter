from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .token_limit_rule_item import TokenLimitRuleItem


@dataclass
class RateLimitsApiKeysCreateResult:
    """Rate limits api keys create result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
