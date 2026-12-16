from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .app_routing_model_group_catalog_modality import AppRoutingModelGroupCatalogModality


@dataclass
class AppRoutingModelGroupCatalog:
    """App routing model group catalog schema exposed by Cloud Router."""
    modalities: List[AppRoutingModelGroupCatalogModality]
