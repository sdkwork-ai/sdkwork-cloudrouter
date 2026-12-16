from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .app_routing_model_group_catalog_model import AppRoutingModelGroupCatalogModel


@dataclass
class AppRoutingModelGroupCatalogVendor:
    """App routing model group catalog vendor schema exposed by Cloud Router."""
    models: List[AppRoutingModelGroupCatalogModel]
    vendor_code: str
    vendor_name: str
