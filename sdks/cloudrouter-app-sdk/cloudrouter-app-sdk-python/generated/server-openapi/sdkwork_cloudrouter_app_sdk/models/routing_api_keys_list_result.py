from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .app_routing_api_key_list_response import AppRoutingApiKeyListResponse


@dataclass
class RoutingApiKeysListResult:
    """Routing api keys list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
