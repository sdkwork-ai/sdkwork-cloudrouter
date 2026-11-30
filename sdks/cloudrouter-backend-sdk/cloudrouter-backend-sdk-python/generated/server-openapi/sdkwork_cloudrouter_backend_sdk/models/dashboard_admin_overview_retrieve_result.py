from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_dashboard_overview import AdminDashboardOverview


@dataclass
class DashboardAdminOverviewRetrieveResult:
    """Dashboard admin overview retrieve result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
