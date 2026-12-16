from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .app_routing_request_trace_list_response import AppRoutingRequestTraceListResponse


@dataclass
class RoutingRequestTracesListResult:
    """Routing request traces list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
