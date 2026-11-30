from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpstreamResourceGroupCatalogItem:
    """Upstream resource group catalog item schema exposed by Cloud Router."""
    capabilities: List[str]
    description: Optional[str]
    group_code: str
    group_name: str
    group_type: str
    resource_count: str
    selection_mode: str
    sort_order: Optional[str]
    vendor_codes: List[str]
