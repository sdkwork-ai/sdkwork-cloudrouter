from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_supplier_endpoint_list_response import UpstreamSupplierEndpointListResponse


@dataclass
class UpstreamSuppliersEndpointsListResult:
    """Upstream suppliers endpoints list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
