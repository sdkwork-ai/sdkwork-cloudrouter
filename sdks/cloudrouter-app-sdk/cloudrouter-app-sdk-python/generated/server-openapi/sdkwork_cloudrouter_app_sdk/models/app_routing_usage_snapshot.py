from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .app_routing_model_stats import AppRoutingModelStats
    from .app_routing_usage_data import AppRoutingUsageData


@dataclass
class AppRoutingUsageSnapshot:
    """App routing usage snapshot schema exposed by Cloud Router."""
    chart_data: List[AppRoutingUsageData]
    model_stats: List[AppRoutingModelStats]
