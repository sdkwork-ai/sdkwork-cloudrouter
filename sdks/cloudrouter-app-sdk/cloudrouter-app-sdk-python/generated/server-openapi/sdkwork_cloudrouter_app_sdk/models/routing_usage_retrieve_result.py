from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .app_routing_usage_snapshot import AppRoutingUsageSnapshot


@dataclass
class RoutingUsageRetrieveResult:
    """Routing usage retrieve result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
