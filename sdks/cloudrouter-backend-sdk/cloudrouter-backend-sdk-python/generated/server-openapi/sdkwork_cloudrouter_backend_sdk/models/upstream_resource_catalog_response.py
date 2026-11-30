from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_resource_catalog_item import UpstreamResourceCatalogItem
    from .upstream_resource_group_catalog_item import UpstreamResourceGroupCatalogItem


@dataclass
class UpstreamResourceCatalogResponse:
    """Upstream resource catalog response schema exposed by Cloud Router."""
    resource_groups: List[UpstreamResourceGroupCatalogItem]
    resources: List[UpstreamResourceCatalogItem]
