from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class OpenAiRechargeOption:
    """OpenAI-compatible open ai recharge option schema exposed by Cloud Router."""
    bonus_points: int
    currency_code: str
    grant_amount: int
    label: str
    package_id: str
    points: int
    price_amount: str
    recommended: bool
