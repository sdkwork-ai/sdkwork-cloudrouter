from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class OfficialPricingRateCondition:
    """Official pricing rate condition schema exposed by Cloud Router."""
    dimension_code: str
    operator_code: str
    value: str
