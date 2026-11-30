from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .page_info import PageInfo
    from .upstream_supplier import UpstreamSupplier


@dataclass
class UpstreamSupplierListResponse:
    """Upstream supplier list response schema exposed by Cloud Router."""
    items: List[UpstreamSupplier]
    page_info: PageInfo
