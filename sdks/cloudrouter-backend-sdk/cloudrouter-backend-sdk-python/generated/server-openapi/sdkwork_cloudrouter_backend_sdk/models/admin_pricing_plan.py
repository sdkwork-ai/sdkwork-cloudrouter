from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminPricingPlan:
    """Admin pricing plan schema exposed by Cloud Router."""
    base_price_side: str
    currency_code: str
    fallback_policy: str
    id: str
    minimum_charge_amount: str
    plan_code: str
    plan_name: str
    rounding_mode: str
    status: str
    charge_mode: Optional[str] = None
    created_at: Optional[str] = None
    effective_from: Optional[str] = None
    effective_to: Optional[str] = None
    settlement_mode: Optional[str] = None
    updated_at: Optional[str] = None
    version: Optional[str] = None
