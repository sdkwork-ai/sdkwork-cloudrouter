from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_supplier_resource_collection_response import UpstreamSupplierResourceCollectionResponse


@dataclass
class UpstreamSuppliersResourcesUpdateResult:
    """Upstream suppliers resources update result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
