from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_supplier_resource_collection import UpstreamSupplierResourceCollection


@dataclass
class UpstreamSupplierResourceCollectionResponse:
    """Upstream supplier resource collection response schema exposed by Cloud Router."""
    item: UpstreamSupplierResourceCollection
