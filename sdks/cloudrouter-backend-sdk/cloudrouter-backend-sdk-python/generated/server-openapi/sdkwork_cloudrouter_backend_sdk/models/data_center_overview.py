from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class DataCenterOverview:
    """Data center overview schema exposed by Cloud Router."""
    pending_exports: str
    sources: str
    success_rate: str
    tables: str
    today_instances: str
