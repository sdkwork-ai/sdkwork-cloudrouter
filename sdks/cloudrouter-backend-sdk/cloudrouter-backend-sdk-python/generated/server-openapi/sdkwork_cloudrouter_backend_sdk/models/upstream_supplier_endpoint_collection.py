from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_supplier_endpoint import UpstreamSupplierEndpoint


@dataclass
class UpstreamSupplierEndpointCollection:
    """Upstream supplier endpoint collection schema exposed by Cloud Router."""
    id: str
    items: List[UpstreamSupplierEndpoint]
