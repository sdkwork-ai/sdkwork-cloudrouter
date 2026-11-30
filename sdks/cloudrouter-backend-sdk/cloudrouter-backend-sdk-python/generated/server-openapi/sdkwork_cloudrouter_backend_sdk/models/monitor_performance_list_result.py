from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .monitor_performance_page import MonitorPerformancePage


@dataclass
class MonitorPerformanceListResult:
    """Monitor performance list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
