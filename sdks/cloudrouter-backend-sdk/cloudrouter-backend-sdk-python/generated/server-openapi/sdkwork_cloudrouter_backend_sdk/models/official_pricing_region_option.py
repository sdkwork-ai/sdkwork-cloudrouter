from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class OfficialPricingRegionOption:
    """Official pricing region option schema exposed by Cloud Router."""
    currency_code: str
    is_global: bool
    rate_count: int
    region_code: str
