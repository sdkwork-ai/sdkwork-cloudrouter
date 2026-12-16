from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .app_routing_model_group_default_set_response import AppRoutingModelGroupDefaultSetResponse


@dataclass
class RoutingModelGroupDefaultsUpdateResult:
    """Routing model group defaults update result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
