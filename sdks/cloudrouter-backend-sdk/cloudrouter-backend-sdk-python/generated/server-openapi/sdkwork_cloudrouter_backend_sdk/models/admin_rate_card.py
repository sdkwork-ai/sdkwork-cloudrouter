from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminRateCard:
    """Admin rate card schema exposed by Cloud Router."""
    id: str
    pricing_plan_id: str
    status: str
    subject_type: str
    created_at: Optional[str] = None
    effective_from: Optional[str] = None
    effective_to: Optional[str] = None
    plan_code: Optional[str] = None
    plan_name: Optional[str] = None
    priority: Optional[int] = None
    subject_code: Optional[str] = None
    subject_id: Optional[str] = None
    updated_at: Optional[str] = None
