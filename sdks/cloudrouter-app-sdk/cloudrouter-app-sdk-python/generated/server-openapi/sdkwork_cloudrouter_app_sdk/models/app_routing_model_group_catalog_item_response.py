from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .app_routing_model_group_catalog import AppRoutingModelGroupCatalog


@dataclass
class AppRoutingModelGroupCatalogItemResponse:
    """App routing model group catalog item response schema exposed by Cloud Router."""
    item: AppRoutingModelGroupCatalog
