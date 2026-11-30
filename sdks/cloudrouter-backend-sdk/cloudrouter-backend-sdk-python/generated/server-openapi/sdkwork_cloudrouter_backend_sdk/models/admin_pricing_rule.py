from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminPricingRule:
    """Admin pricing rule schema exposed by Cloud Router."""
    formula_mode: str
    id: str
    pricing_plan_id: str
    rule_code: str
    status: str
    catalog_key: Optional[str] = None
    conditions: Optional[List[Dict[str, Any]]] = None
    created_at: Optional[str] = None
    effective_from: Optional[str] = None
    effective_to: Optional[str] = None
    markup_amount: Optional[str] = None
    meter_code: Optional[str] = None
    multiplier: Optional[str] = None
    operation_code: Optional[str] = None
    plan_code: Optional[str] = None
    priority: Optional[int] = None
    product_code: Optional[str] = None
    provider_code: Optional[str] = None
    region_code: Optional[str] = None
    schedule: Optional[Dict[str, Any]] = None
    unit_price_override: Optional[str] = None
    updated_at: Optional[str] = None
