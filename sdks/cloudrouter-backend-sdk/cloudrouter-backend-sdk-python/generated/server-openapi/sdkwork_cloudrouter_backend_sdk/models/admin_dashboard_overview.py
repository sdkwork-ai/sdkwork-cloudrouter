from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_dashboard_pie_chart_item import AdminDashboardPieChartItem
    from .admin_dashboard_recent_usage_item import AdminDashboardRecentUsageItem
    from .admin_dashboard_traffic_item import AdminDashboardTrafficItem


@dataclass
class AdminDashboardOverview:
    """Admin dashboard overview schema exposed by Cloud Router."""
    active_users: str
    model_distribution: List[AdminDashboardPieChartItem]
    multimodal: List[AdminDashboardPieChartItem]
    recent_usage: List[AdminDashboardRecentUsageItem]
    traffic: List[AdminDashboardTrafficItem]
    user_consumption: List[AdminDashboardPieChartItem]
