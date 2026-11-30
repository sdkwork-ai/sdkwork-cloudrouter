from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_supplier_resource_list_response import UpstreamSupplierResourceListResponse


@dataclass
class UpstreamSuppliersResourcesListResult:
    """Upstream suppliers resources list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
