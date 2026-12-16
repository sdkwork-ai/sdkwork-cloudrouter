from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class OfficialPricingRateTier:
    """Official pricing rate tier schema exposed by Cloud Router."""
    currency_code: str
    flat_amount: str
    lower_bound: str
    tier_code: str
    unit_price: str
    unit_size: str
    upper_bound: Optional[str] = None
