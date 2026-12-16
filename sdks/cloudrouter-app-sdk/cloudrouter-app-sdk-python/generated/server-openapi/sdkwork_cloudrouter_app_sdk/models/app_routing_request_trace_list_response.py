from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .app_routing_request_trace import AppRoutingRequestTrace
    from .page_info import PageInfo


@dataclass
class AppRoutingRequestTraceListResponse:
    """App routing request trace list response schema exposed by Cloud Router."""
    items: List[AppRoutingRequestTrace]
    page_info: PageInfo
