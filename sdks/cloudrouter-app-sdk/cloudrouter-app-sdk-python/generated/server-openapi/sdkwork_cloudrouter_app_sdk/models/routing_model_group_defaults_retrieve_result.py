from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .app_routing_model_group_defaults_item_response import AppRoutingModelGroupDefaultsItemResponse


@dataclass
class RoutingModelGroupDefaultsRetrieveResult:
    """Routing model group defaults retrieve result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
