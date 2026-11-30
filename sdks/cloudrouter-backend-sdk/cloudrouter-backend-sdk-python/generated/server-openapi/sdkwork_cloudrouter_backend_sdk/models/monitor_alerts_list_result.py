from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .monitor_alert_page import MonitorAlertPage


@dataclass
class MonitorAlertsListResult:
    """Monitor alerts list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
