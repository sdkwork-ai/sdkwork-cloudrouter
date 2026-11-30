from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .model_limit_rule_page import ModelLimitRulePage


@dataclass
class RateLimitsModelsListResult:
    """Rate limits models list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
