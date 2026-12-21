from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class OpenAiRechargeBalance:
    """OpenAI-compatible open ai recharge balance schema exposed by Cloud Router."""
    amount: str
    checked_at: str
    currency_code: Optional[str]
    frozen: str
    unit: str
