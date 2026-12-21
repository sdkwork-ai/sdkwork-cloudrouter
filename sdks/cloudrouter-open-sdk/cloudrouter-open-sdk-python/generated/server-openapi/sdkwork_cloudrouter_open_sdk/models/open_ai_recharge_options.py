from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .open_ai_recharge_option import OpenAiRechargeOption


@dataclass
class OpenAiRechargeOptions:
    """OpenAI-compatible open ai recharge options schema exposed by Cloud Router."""
    agreement: str
    currency_code: str
    custom_amount_supported: bool
    items: List[OpenAiRechargeOption]
    points_unit: str
    max_amount: Optional[str] = None
    min_amount: Optional[str] = None
