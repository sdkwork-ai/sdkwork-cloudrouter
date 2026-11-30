from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .page_info import PageInfo
    from .upstream_supplier_endpoint import UpstreamSupplierEndpoint


@dataclass
class UpstreamSupplierEndpointListResponse:
    """Upstream supplier endpoint list response schema exposed by Cloud Router."""
    items: List[UpstreamSupplierEndpoint]
    page_info: PageInfo
