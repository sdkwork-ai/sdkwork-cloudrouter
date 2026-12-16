from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpstreamAccountGroupBillingPeakWindow:
    """One weekly peak window, evaluated in the schedule time zone."""
    days_of_week: List[int]
    end_day_offset: int
    end_time: str
    start_time: str
    window_code: str
    holiday_only: Optional[bool] = None
