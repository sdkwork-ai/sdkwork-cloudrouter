from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .app_routing_model_group_option import AppRoutingModelGroupOption


@dataclass
class AppRoutingModelGroupCatalogModel:
    """App routing model group catalog model schema exposed by Cloud Router."""
    catalog_key: str
    default_group_codes: List[str]
    display_name: str
    groups: List[AppRoutingModelGroupOption]
    modalities: List[str]
    model: str
    vendor_code: str
    default_source: Optional[str] = None
