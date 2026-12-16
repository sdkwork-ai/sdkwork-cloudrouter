from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_account_group_billing_peak_window import UpstreamAccountGroupBillingPeakWindow


@dataclass
class UpstreamAccountGroupBillingSchedule:
    """Peak/off-peak schedule: which wall-clock hours count as peak for one account group, and in which time zone those hours are read. All values are locale-free codes (IANA zone name, ISO weekdays 1=Monday..7=Sunday, HH:mm:ss wall-clock), so the schedule never has to be rewritten when the console language changes."""
    holiday_dates: List[str]
    peak_windows: List[UpstreamAccountGroupBillingPeakWindow]
    time_zone: str
