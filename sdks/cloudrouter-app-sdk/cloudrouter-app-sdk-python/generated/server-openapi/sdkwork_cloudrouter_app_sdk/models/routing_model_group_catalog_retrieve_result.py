from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .app_routing_model_group_catalog_item_response import AppRoutingModelGroupCatalogItemResponse


@dataclass
class RoutingModelGroupCatalogRetrieveResult:
    """Routing model group catalog retrieve result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
