from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .settlements_dashboard_snapshot import SettlementsDashboardSnapshot


@dataclass
class SettlementsDashboardRetrieveResult:
    """Settlements dashboard retrieve result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
