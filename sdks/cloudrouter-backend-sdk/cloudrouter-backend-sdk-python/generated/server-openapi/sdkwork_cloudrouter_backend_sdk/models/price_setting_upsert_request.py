from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class PriceSettingUpsertRequest:
    """Price setting upsert request schema exposed by Cloud Router."""
    formula_mode: str
    official_rate_code: str
    pricing_plan_id: str
    effective_from: Optional[str] = None
    effective_to: Optional[str] = None
    markup_amount: Optional[str] = None
    multiplier: Optional[str] = None
    priority: Optional[str] = None
    rule_id: Optional[str] = None
    schedule: Optional[Dict[str, Any]] = None
    status: Optional[str] = None
    unit_price_override: Optional[str] = None
