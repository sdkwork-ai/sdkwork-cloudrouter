from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_supplier_endpoint_collection import UpstreamSupplierEndpointCollection


@dataclass
class UpstreamSupplierEndpointCollectionResponse:
    """Upstream supplier endpoint collection response schema exposed by Cloud Router."""
    item: UpstreamSupplierEndpointCollection
