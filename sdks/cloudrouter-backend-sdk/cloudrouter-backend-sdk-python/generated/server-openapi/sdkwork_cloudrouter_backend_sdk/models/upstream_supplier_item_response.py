from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_supplier import UpstreamSupplier


@dataclass
class UpstreamSupplierItemResponse:
    """Upstream supplier item response schema exposed by Cloud Router."""
    item: UpstreamSupplier
