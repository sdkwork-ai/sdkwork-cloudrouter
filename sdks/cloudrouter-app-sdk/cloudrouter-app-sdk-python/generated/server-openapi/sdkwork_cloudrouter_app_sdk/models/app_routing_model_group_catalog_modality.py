from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .app_routing_model_group_catalog_vendor import AppRoutingModelGroupCatalogVendor


@dataclass
class AppRoutingModelGroupCatalogModality:
    """App routing model group catalog modality schema exposed by Cloud Router."""
    modality: str
    vendors: List[AppRoutingModelGroupCatalogVendor]
