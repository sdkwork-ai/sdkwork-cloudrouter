from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class RechargeSettingsUpdateRequest:
    """Recharge settings update request schema exposed by Cloud Router."""
    base_currency_code: str
    base_points_per_cny: str
    currency_to_cny_rates: Dict[str, str]
