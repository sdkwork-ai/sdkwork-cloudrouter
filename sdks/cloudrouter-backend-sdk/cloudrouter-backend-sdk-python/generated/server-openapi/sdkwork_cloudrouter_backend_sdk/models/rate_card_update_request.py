from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class RateCardUpdateRequest:
    """Rate card update request schema exposed by Cloud Router."""
    pricing_plan_id: str
    status: str
    subject_type: str
    effective_from: Optional[str] = None
    effective_to: Optional[str] = None
    priority: Optional[int] = None
    subject_code: Optional[str] = None
    subject_id: Optional[str] = None
