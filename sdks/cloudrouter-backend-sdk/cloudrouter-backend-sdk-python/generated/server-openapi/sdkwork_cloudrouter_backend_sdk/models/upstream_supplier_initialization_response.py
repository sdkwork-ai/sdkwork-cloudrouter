from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .upstream_supplier_initialization import UpstreamSupplierInitialization


@dataclass
class UpstreamSupplierInitializationResponse:
    """Upstream supplier initialization response schema exposed by Cloud Router."""
    item: UpstreamSupplierInitialization
