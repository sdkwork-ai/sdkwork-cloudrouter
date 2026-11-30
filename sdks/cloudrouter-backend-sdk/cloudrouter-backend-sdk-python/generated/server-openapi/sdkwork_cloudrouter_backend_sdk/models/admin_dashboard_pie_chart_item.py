from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminDashboardPieChartItem:
    """Admin dashboard pie chart item schema exposed by Cloud Router."""
    color: str
    name: str
    value: float
