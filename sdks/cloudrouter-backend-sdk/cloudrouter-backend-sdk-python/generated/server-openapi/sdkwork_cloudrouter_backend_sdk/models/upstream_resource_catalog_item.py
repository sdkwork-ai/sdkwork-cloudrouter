from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpstreamResourceCatalogItem:
    """Upstream resource catalog item schema exposed by Cloud Router."""
    api_endpoint_code: Optional[str]
    capabilities: List[str]
    capability: Optional[str]
    display_name: str
    modality_code: Optional[str]
    resource_code: str
    resource_type: str
    sort_order: Optional[str]
    vendor_code: Optional[str]
