from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_supplier_endpoint_collection_response import UpstreamSupplierEndpointCollectionResponse


@dataclass
class UpstreamSuppliersEndpointsUpdateResult:
    """Upstream suppliers endpoints update result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
