from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class RechargePackageMutationRequest:
    """Recharge package mutation request schema exposed by Cloud Router."""
    bonus_points: str
    currency_code: str
    discount: int
    price_amount: str
    status: str
