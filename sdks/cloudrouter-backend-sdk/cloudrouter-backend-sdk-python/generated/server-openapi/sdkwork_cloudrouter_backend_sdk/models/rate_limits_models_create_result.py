from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .model_limit_rule_item import ModelLimitRuleItem


@dataclass
class RateLimitsModelsCreateResult:
    """Rate limits models create result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
